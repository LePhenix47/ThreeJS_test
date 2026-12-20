import { Camera, Vector3 } from "three";
import { OrbitControls } from "three/examples/jsm/Addons.js";

import type { CursorHandle } from "@components/Cursor/Cursor";
import type { ViewGizmoHandle } from "@components/ViewGizmo/ViewGizmo";
import AxisViewSnapper from "@modules/webgl/Experience/three/controls/AxisViewSnapper";
import MiddleDragNavigator from "@modules/webgl/Experience/three/controls/MiddleDragNavigator";
import WalkController from "@modules/webgl/Experience/three/controls/WalkController";
import type { InputAction } from "@utils/classes/key-bindings";

/**
 * `OrbitControls` with Blender's viewport navigation on top. Each feature is its own class
 * (`AxisViewSnapper`, `MiddleDragNavigator`, `WalkController`) and moves the camera through this
 * class' public API only (`rotateLeft`, `pan`, `target`, ...).
 *
 * `enabled` doubles as a lock: the running feature sets it to `false`, so the others can't start.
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

    // ? Blender keeps left/right click for selection, and `MiddleDragNavigator` handles the middle button itself.
    this.mouseButtons.LEFT = null;
    this.mouseButtons.MIDDLE = null;
    this.mouseButtons.RIGHT = null;

    this.axisViewSnapper = new AxisViewSnapper(this);
    this.middleDragNavigator = new MiddleDragNavigator(this);
    this.walkController = new WalkController(this);
  }

  /** Forwards the React `Cursor` handle to `MiddleDragNavigator`. */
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
    if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < axisAlignedThreshold)
      return;

    this.setPerspective(true);
  }

  /** Forwards to `AxisViewSnapper`, so a gizmo click tweens exactly like its numpad shortcut. */
  public snapToView(action: InputAction): void {
    this.axisViewSnapper.snapTo(action);
  }

  /** Orbits as usual, or moves the camera with `WalkController` while walking. */
  public override update(deltaTime?: number | null): boolean {
    // ? `super()` already calls `update()` once, before `walkController` exists, hence the `?.`.
    const hasChanged: boolean = this.walkController?.isActive
      ? this.tickWalk(deltaTime)
      : super.update(deltaTime);

    this.viewGizmoHandle?.setOrientation(this.object.quaternion);

    return hasChanged;
  }

  /** Walk moves the camera itself, so the frame always counts as changed. */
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
