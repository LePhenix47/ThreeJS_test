import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { OrbitControlsEventMap } from "three/examples/jsm/controls/OrbitControls.js";

import type { CursorImageSource } from "./cursor/cursor-images";
import CursorSwitch from "./cursor/CursorSwitch";
import type { VirtualCursorOption } from "./cursor/CursorSwitch";
import AxisViewSnapper from "./features/AxisViewSnapper";
import MiddleDragNavigator from "./features/MiddleDragNavigator";
import type { SnapSettings } from "./features/AxisViewSnapper";
import type { DragSettings } from "./features/MiddleDragNavigator";
import WalkController from "./features/WalkController";
import type { WalkSettings } from "./features/WalkController";
import KeyBindings from "./KeyBindings";
import type { BlenderAction, Bindings } from "./KeyBindings";
import type {
  AxisViewName,
  SideViewAxis,
  ViewGizmoHandle,
  VirtualCursorHandle,
} from "./types";
import { AXIS_ALIGNED_THRESHOLD } from "./utils";

/** Everything the features read while running. Change any value live, e.g. `controls.settings.walk.speed = 8`. */
export type BlenderControlsSettings = {
  snap: SnapSettings;
  walk: WalkSettings;
  drag: DragSettings;
  /** Blender's Auto Perspective: axis snaps ask for ortho, orbiting out of one asks for perspective. */
  autoPerspective: boolean;
};

export type BlenderControlsOptions = Partial<{
  /** Overrides some default combos, see `DEFAULT_BINDINGS`. */
  bindings: Partial<Bindings>;
  snap: Partial<SnapSettings>;
  walk: Partial<WalkSettings>;
  drag: Partial<DragSettings>;
  autoPerspective: boolean;
  /**
   * Built-in DOM cursor shown during pointer-locked drags, unless `attachCursor` gave another one.
   * `true` picks the OS-looking image, `false` shows none, `{ src }` uses your own: one URL for
   * every OS, or one per OS like `{ src: { windows: url, mac: url } }`. `{ element }` shows your
   * own element, still shown, hidden and positioned by the lib. Tip point and size: see the
   * `--bc-cursor-hotspot-*` and `--bc-cursor-scale` variables in `blender-controls.css`.
   */
  virtualCursor: VirtualCursorOption;
}>;

export type BlenderControlsEventMap = OrbitControlsEventMap & {
  /** The controls want this projection. Swap the camera, then set `controls.object` to it. */
  projectionchange: { isPerspective: boolean };
  /** The ortho side view changed, `null` once it's no longer one. */
  sideviewchange: { axis: SideViewAxis | null };
  walkstart: Record<never, never>;
  walkend: { confirmed: boolean };
};

type BlenderControlsEventType = Extract<keyof BlenderControlsEventMap, string>;

/**
 * `OrbitControls` with Blender's viewport navigation on top. Each feature is its own class
 * (`AxisViewSnapper`, `MiddleDragNavigator`, `WalkController`) and moves the camera through this
 * class' public API only (`rotateLeft`, `pan`, `target`, ...).
 *
 * `enabled` doubles as a lock: the running feature sets it to `false`, so the others can't start.
 */
class BlenderControls extends OrbitControls {
  public static readonly CONFIG = {
    defaults: {
      autoPerspective: true,
      virtualCursor: true,
    },
  } as const;

  /** Live settings, see {@link BlenderControlsSettings}. */
  public readonly settings: BlenderControlsSettings;

  private readonly keyBindings: KeyBindings;
  private readonly cursorSwitch: CursorSwitch;

  private readonly axisViewSnapper: AxisViewSnapper;
  private readonly middleDragNavigator: MiddleDragNavigator;
  private readonly walkController: WalkController;

  private viewGizmo: ViewGizmoHandle | null = null;
  private sideViewAxis: SideViewAxis | null = null;
  private readonly viewDirection = new THREE.Vector3();

  // ? The camera only knows its type, OrbitControls is typed for any `Camera`.
  private get isPerspective(): boolean {
    return !("isOrthographicCamera" in this.object);
  }

  constructor(
    object: THREE.Camera,
    domElement: HTMLElement | SVGElement | null,
    options: BlenderControlsOptions = {},
  ) {
    super(object, domElement);

    const { defaults } = BlenderControls.CONFIG;
    const {
      bindings = {},
      snap = {},
      walk = {},
      drag = {},
      autoPerspective = defaults.autoPerspective,
      virtualCursor = defaults.virtualCursor,
    } = options;

    // ? Blender keeps left/right click for selection, and `MiddleDragNavigator` handles the middle button itself.
    this.mouseButtons.LEFT = null;
    this.mouseButtons.MIDDLE = null;
    this.mouseButtons.RIGHT = null;

    this.settings = {
      snap: { ...AxisViewSnapper.CONFIG.defaults, ...snap },
      walk: { ...WalkController.CONFIG.defaults, ...walk },
      drag: { ...MiddleDragNavigator.CONFIG.defaults, ...drag },
      autoPerspective,
    };
    this.keyBindings = new KeyBindings(bindings);
    this.cursorSwitch = new CursorSwitch(virtualCursor);

    const { settings, keyBindings } = this;
    this.axisViewSnapper = new AxisViewSnapper(this, keyBindings, settings.snap);
    this.middleDragNavigator = new MiddleDragNavigator(
      this,
      keyBindings,
      this.cursorSwitch,
      settings.drag,
    );
    this.walkController = new WalkController(this, keyBindings, settings.walk);

    this.keyBindings.on("toggleProjection", this.onToggleProjection);
  }

  /** Shows `handle` during pointer-locked drags instead of the built-in cursor, e.g. a React component. */
  public attachCursor(handle: VirtualCursorHandle): void {
    this.cursorSwitch.attach(handle);
  }

  /**
   * Swaps the built-in cursor's image, same values as the `virtualCursor` option's `src`.
   * `undefined` goes back to the OS-looking one. Attached cursors (`attachCursor`) pick their own image.
   */
  public setCursorImage(image?: CursorImageSource): void {
    this.cursorSwitch.setBuiltInImage(image);
  }

  /** Hands `handle` the camera's orientation every frame, `null` to stop. */
  public attachViewGizmo(handle: ViewGizmoHandle | null): void {
    this.viewGizmo = handle;
  }

  /** Tweens to an axis view, same as its numpad shortcut. */
  public snapToView(view: AxisViewName): void {
    this.axisViewSnapper.snapTo(view);
  }

  /** Copy of the current key bindings, e.g. to save them. */
  public getBindings(): Bindings {
    return this.keyBindings.getBindings();
  }

  /** Replaces several bindings as given, without resolving conflicts. Meant for restoring saved bindings. */
  public setBindings(bindings: Partial<Bindings>): void {
    this.keyBindings.setBindings(bindings);
  }

  /** Binds `combo` to `action`, returns the action that lost that combo, if any. */
  public setBinding(action: BlenderAction, combo: string): BlenderAction | null {
    return this.keyBindings.setBinding(action, combo);
  }

  /** Hands the next combo the user presses to `onCaptured` instead of triggering its action, for rebind UIs. */
  public captureNextCombo(onCaptured: (combo: string) => void): void {
    this.keyBindings.captureNextCombo(onCaptured);
  }

  /** Host hook for `AxisViewSnapper`: Auto Perspective switches axis views to ortho. */
  public onAxisSnap(): void {
    if (!this.settings.autoPerspective) return;

    this.requestProjection(false);
  }

  /** Host hook for `MiddleDragNavigator`: Auto Perspective leaves ortho when orbiting out of an axis view. */
  public onOrbitStart(): void {
    if (!this.settings.autoPerspective) return;

    const { x, y, z } = this.object.getWorldDirection(this.viewDirection);
    if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < AXIS_ALIGNED_THRESHOLD) {
      return;
    }

    this.requestProjection(true);
  }

  /** Host hook for `WalkController`. */
  public onWalkStart(): void {
    this.emit("walkstart", {});
  }

  /** Host hook for `WalkController`, `confirmed` is false when the walk got cancelled. */
  public onWalkEnd(confirmed: boolean): void {
    this.emit("walkend", { confirmed });
  }

  /** Orbits as usual, or moves the camera with `WalkController` while walking. Call it every frame. */
  public override update(deltaTime?: number | null): boolean {
    // ? `super()` already calls `update()` once, before any field below exists.
    if (!this.walkController) return super.update(deltaTime);

    const hasChanged: boolean = this.walkController.isActive
      ? this.tickWalk(deltaTime)
      : this.tickOrbit(deltaTime);

    this.viewGizmo?.setOrientation(this.object.quaternion);
    this.updateSideViewAxis();

    return hasChanged;
  }

  public override dispose(): void {
    this.axisViewSnapper.destroy();
    this.middleDragNavigator.destroy();
    this.walkController.destroy();
    this.keyBindings.dispose();
    this.cursorSwitch.destroy();

    super.dispose();
  }

  private onToggleProjection = (): void => {
    this.requestProjection(!this.isPerspective);
  };

  /** Asks the app for a projection, only when it differs from the current camera. */
  private requestProjection(isPerspective: boolean): void {
    if (isPerspective === this.isPerspective) return;

    this.emit("projectionchange", { isPerspective });
  }

  /** Walk moves the camera itself, so the frame always counts as changed. */
  private tickWalk(deltaTime?: number | null): boolean {
    this.walkController.tick(deltaTime ?? 0);
    return true;
  }

  /** Snap tween first, its rotation is applied by OrbitControls' own update right after. */
  private tickOrbit(deltaTime?: number | null): boolean {
    this.axisViewSnapper.tick();
    return super.update(deltaTime);
  }

  /** Emits `sideviewchange` when the camera enters, leaves or switches ortho side view. */
  private updateSideViewAxis(): void {
    const axis: SideViewAxis | null = this.getSideViewAxis();
    if (axis === this.sideViewAxis) return;

    this.sideViewAxis = axis;
    this.emit("sideviewchange", { axis });
  }

  /** World axis the camera looks along in an ortho side view, `null` in any other view. */
  private getSideViewAxis(): SideViewAxis | null {
    if (this.isPerspective) return null;

    const { x, z } = this.object.getWorldDirection(this.viewDirection);
    if (Math.abs(x) > AXIS_ALIGNED_THRESHOLD) return "x";
    if (Math.abs(z) > AXIS_ALIGNED_THRESHOLD) return "z";

    return null;
  }

  /** `dispatchEvent` typed for this class' extra events, OrbitControls only types its own. */
  private emit<T extends BlenderControlsEventType>(
    type: T,
    data: Omit<BlenderControlsEventMap[T], "type">,
  ): void {
    const dispatcher = this as unknown as THREE.EventDispatcher<BlenderControlsEventMap>;
    dispatcher.dispatchEvent({ type, ...data } as never);
  }
}

// ? Merges typed overloads for the extra events into the class, so listeners get `isPerspective`, `axis`...
interface BlenderControls {
  addEventListener<T extends BlenderControlsEventType>(
    type: T,
    listener: THREE.EventListener<BlenderControlsEventMap[T], T, this>,
  ): void;
  removeEventListener<T extends BlenderControlsEventType>(
    type: T,
    listener: THREE.EventListener<BlenderControlsEventMap[T], T, this>,
  ): void;
}

export default BlenderControls;
