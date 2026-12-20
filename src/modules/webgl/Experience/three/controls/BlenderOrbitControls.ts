import { Camera, Vector3 } from "three";
import { OrbitControls } from "three/examples/jsm/Addons.js";

import type { CursorHandle } from "@components/Cursor/Cursor";
import type { ViewGizmoHandle } from "@components/ViewGizmo/ViewGizmo";
import AxisViewSnapper from "@modules/webgl/Experience/three/controls/AxisViewSnapper";
import MiddleDragNavigator from "@modules/webgl/Experience/three/controls/MiddleDragNavigator";
import WalkController from "@modules/webgl/Experience/three/controls/WalkController";
import type { InputAction } from "@utils/classes/key-bindings";

/**
 * `OrbitControls` with Blender's viewport navigation layered on top, split across three
 * collaborators: `AxisViewSnapper` (numpad views), `MiddleDragNavigator` (middle-drag
 * orbit/pan/zoom/dolly), `WalkController` (Shift+F Walk). Each is handed `this` as its "host" —
 * `OrbitControls`' own public API (`pan`, `rotateLeft`, `rotateUp`, `object`, `target`, `enabled`,
 * ...) is all any of them needs, so none touch private internals and this class stays stable
 * across three.js upgrades.
 *
 * `enabled` doubles as the lock each collaborator uses to keep the other two from starting mid
 * mode: whichever one is active sets it `false` for its duration, and the other two's start
 * handlers both check it before requesting their own Pointer Lock.
 */
class BlenderOrbitControls extends OrbitControls {
  public static readonly CONFIG = {
    // ? Blender's `AXIS_DEPTH_BIAS`: past this, the view counts as looking straight down an axis.
    axisAlignedThreshold: 0.99,
  } as const;

  private readonly axisViewSnapper: AxisViewSnapper;
  private readonly middleDragNavigator: MiddleDragNavigator;
  private readonly walkController: WalkController;
  private viewGizmoHandle: ViewGizmoHandle | null = null;

  constructor(
    object: Camera,
    domElement: HTMLElement | SVGElement | null,
    private readonly setPerspective: (isPerspective: boolean) => void,
  ) {
    super(object, domElement);

    // ? LMB/RMB are tool/selection clicks in Blender, not camera navigation, so they're freed up
    // ? here instead of rotating/panning by default. MIDDLE is left unmapped on purpose — see
    // ? `MiddleDragNavigator`, its dispatch is handled there instead of through `mouseButtons`.
    this.mouseButtons.LEFT = null;
    this.mouseButtons.MIDDLE = null;
    this.mouseButtons.RIGHT = null;

    this.axisViewSnapper = new AxisViewSnapper(this);
    this.middleDragNavigator = new MiddleDragNavigator(this);
    this.walkController = new WalkController(this);
  }

  /** Forwards to the `VirtualCursor` `MiddleDragNavigator` drives during middle-drag. */
  public attachCursorHandle(handle: CursorHandle): void {
    this.middleDragNavigator.attachCursorHandle(handle);
  }

  /** Hands the view gizmo the camera's orientation every frame, see `update()`. */
  public attachViewGizmoHandle(handle: ViewGizmoHandle): void {
    this.viewGizmoHandle = handle;
  }

  /** Blender's Auto Perspective: snapping to an axis view switches to orthographic. */
  public onAxisSnap(): void {
    this.setPerspective(false);
  }

  /** Blender's Auto Perspective: orbiting out of an axis view switches back to perspective. */
  public onOrbitStart(): void {
    const { axisAlignedThreshold } = BlenderOrbitControls.CONFIG;
    const { x, y, z } = this.object.getWorldDirection(new Vector3());
    if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < axisAlignedThreshold) return;

    this.setPerspective(true);
  }

  /** Forwards to `AxisViewSnapper`, so a gizmo click tweens exactly like its numpad shortcut. */
  public snapToView(action: InputAction): void {
    this.axisViewSnapper.snapTo(action);
  }

  /**
   * While walking, the free-look camera transform is driven directly by `WalkController.tick`
   * instead of `OrbitControls`' own orbit-around-a-target math — the two models are mutually
   * exclusive, a camera can't be mid-orbit and mid-walk at once.
   */
  public override update(deltaTime?: number | null): boolean {
    // ? `super(object, domElement)` calls `update()` once before this constructor's body runs,
    // ? so the collaborator fields below don't exist yet at that first call.
    const hasChanged: boolean = this.walkController?.isActive
      ? this.tickWalk(deltaTime)
      : super.update(deltaTime);

    this.viewGizmoHandle?.setOrientation(this.object.quaternion);

    return hasChanged;
  }

  private tickWalk(deltaTime?: number | null): boolean {
    this.walkController.tick(deltaTime ?? 0);
    return true;
  }

  public override dispose(): void {
    this.axisViewSnapper.destroy();
    this.middleDragNavigator.destroy();
    this.walkController.destroy();

    super.dispose();
  }
}

export default BlenderOrbitControls;
