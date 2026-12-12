import { Camera, Vector3 } from "three";
import { OrbitControls } from "three/examples/jsm/Addons.js";

import { shortestAngleDelta } from "@/utils/numbers/math";

type AxisView = {
  readonly azimuth: number | null;
  readonly polar: number;
};

type MiddleDragMode = "rotate" | "pan" | "zoom" | "dolly";

/**
 * `OrbitControls` with Blender's viewport navigation layered on top: middle-mouse drag for
 * orbit/pan/zoom/dolly (plain/Shift/Ctrl/Shift+Ctrl), numpad axis-snap views. Built on
 * `OrbitControls`' public API (`pan`, `rotateLeft`, `rotateUp`, `dollyIn`, `dollyOut`,
 * `getPolarAngle`, `getAzimuthalAngle`, `getDistance`, `object`, `target`) — no private
 * internals touched, so it stays stable across three.js upgrades.
 *
 * The middle button's dispatch is handled entirely by this class' own pointer listeners, not
 * `mouseButtons` + `OrbitControls`' native dispatch. That dispatch only supports a binary flip
 * (a modifier key swaps a button between two mapped actions), which can't represent four distinct
 * actions on one button.
 */
class BlenderOrbitControls extends OrbitControls {
  public static readonly CONFIG = {
    // ? Keyed by `event.code`, or `Ctrl+${event.code}` for the opposite-side view. `azimuth:
    // ? null` means "leave horizontal orbit untouched" — at the poles (top/bottom) it has no
    // ? visual meaning, so snapping it would just spin the view for no reason.
    axisViews: new Map<string, AxisView>([
      ["Numpad1", { azimuth: 0, polar: Math.PI / 2 }], // Front
      ["Ctrl+Numpad1", { azimuth: Math.PI, polar: Math.PI / 2 }], // Back
      ["Numpad3", { azimuth: Math.PI / 2, polar: Math.PI / 2 }], // Right
      ["Ctrl+Numpad3", { azimuth: -Math.PI / 2, polar: Math.PI / 2 }], // Left
      ["Numpad7", { azimuth: null, polar: 0 }], // Top
      ["Ctrl+Numpad7", { azimuth: null, polar: Math.PI }], // Bottom
    ]),
    // ? Drag-based zoom/dolly have no native per-pixel formula to mirror — only the scroll wheel
    // ? does, tuned for its own much larger per-notch deltaY. These are starting points, expect
    // ? to retune by feel once tested with a real mouse.
    zoomDragSensitivity: 0.08,
    dollyDragSensitivity: 0.003,
  } as const;

  private dragMode: MiddleDragMode | null = null;

  private readonly onAxisViewKey = (event: KeyboardEvent): void => {
    const key: string = event.ctrlKey ? `Ctrl+${event.code}` : event.code;

    const view: AxisView | undefined =
      BlenderOrbitControls.CONFIG.axisViews.get(key);
    if (!view) return;

    event.preventDefault();
    this.snapToAxisView(view);
  };

  private readonly onMiddleButtonDown = (event: PointerEvent): void => {
    if (event.button !== 1 || !this.domElement) return;

    event.preventDefault();
    this.dragMode = BlenderOrbitControls.resolveDragMode(event);

    this.domElement.ownerDocument.addEventListener(
      "pointermove",
      this.onMiddleButtonMove,
    );
    this.domElement.ownerDocument.addEventListener(
      "pointerup",
      this.onMiddleButtonUp,
    );
  };

  private readonly onMiddleButtonMove = (event: PointerEvent): void => {
    if (!this.dragMode) return;

    const { movementX, movementY } = event;

    const dragHandlers: Record<MiddleDragMode, () => void> = {
      rotate: () => this.dragRotate(movementX, movementY),
      pan: () => super.pan(movementX, movementY),
      zoom: () => this.dragZoom(movementY),
      dolly: () => this.dragDolly(movementY),
    };

    dragHandlers[this.dragMode]();
  };

  private readonly onMiddleButtonUp = (): void => {
    this.dragMode = null;
    if (!this.domElement) return;

    this.domElement.ownerDocument.removeEventListener(
      "pointermove",
      this.onMiddleButtonMove,
    );
    this.domElement.ownerDocument.removeEventListener(
      "pointerup",
      this.onMiddleButtonUp,
    );
  };

  constructor(
    object: Camera,
    domElement: HTMLElement | SVGElement | null = null,
  ) {
    super(object, domElement);

    // ? LMB/RMB are tool/selection clicks in Blender, not camera navigation, so they're freed up
    // ? here instead of rotating/panning by default. MIDDLE is left unmapped on purpose — see the
    // ? class doc comment, its dispatch is handled below instead of through `mouseButtons`.
    this.mouseButtons.LEFT = null;
    this.mouseButtons.MIDDLE = null;
    this.mouseButtons.RIGHT = null;

    this.setBlenderKeyBindings();
    this.setMiddleButtonBindings();
  }

  private setBlenderKeyBindings(): void {
    window.addEventListener("keydown", this.onAxisViewKey);
  }

  private setMiddleButtonBindings(): void {
    if (!this.domElement) return;

    this.domElement.addEventListener("pointerdown", this.onMiddleButtonDown);
  }

  private static resolveDragMode(event: PointerEvent): MiddleDragMode {
    if (event.shiftKey && event.ctrlKey) return "dolly";
    if (event.ctrlKey) return "zoom";
    if (event.shiftKey) return "pan";

    return "rotate";
  }

  private dragRotate(movementX: number, movementY: number): void {
    if (!this.domElement) return;

    const { clientHeight } = this.domElement;
    const twoPi = Math.PI * 2;

    super.rotateLeft((twoPi * movementX * this.rotateSpeed) / clientHeight);
    super.rotateUp((twoPi * movementY * this.rotateSpeed) / clientHeight);
  }

  // ? Mirrors the scroll wheel's own dolly-scale formula, just fed a drag delta instead of a
  // ? wheel notch. Moving up (negative movementY) zooms in, matching Blender's Ctrl+MMB feel.
  private dragZoom(movementY: number): void {
    const { zoomDragSensitivity } = BlenderOrbitControls.CONFIG;
    const scale = Math.pow(
      0.95,
      this.zoomSpeed * Math.abs(movementY) * zoomDragSensitivity,
    );

    if (movementY < 0) {
      super.dollyIn(scale);
    } else if (movementY > 0) {
      super.dollyOut(scale);
    }
  }

  /**
   * Translates the camera and its target together along the view direction, distance-to-target
   * held constant — Blender's Dolly. Unlike zoom, there's no pivot to stop at, since the pivot
   * moves with the camera instead of staying fixed.
   */
  private dragDolly(movementY: number): void {
    if (movementY === 0) return;

    const { dollyDragSensitivity } = BlenderOrbitControls.CONFIG;
    const { object: camera, target } = this;

    const distance: number = super.getDistance();
    const forward: Vector3 = new Vector3()
      .subVectors(target, camera.position)
      .normalize();

    const amount: number = -movementY * distance * dollyDragSensitivity;

    camera.position.addScaledVector(forward, amount);
    target.addScaledVector(forward, amount);

    this.update();
  }

  /**
   * Rotates to a preset axis view, preserving the current zoom distance — matches Blender's
   * numpad views. Relies on `enableDamping` to ease into position over the next few frames, the
   * same mechanism a normal drag already uses, so no extra tweening is needed.
   */
  private snapToAxisView({ azimuth, polar }: AxisView): void {
    const currentPolar: number = super.getPolarAngle();
    super.rotateUp(-(polar - currentPolar));

    if (azimuth === null) return;

    const currentAzimuth: number = super.getAzimuthalAngle();
    super.rotateLeft(-shortestAngleDelta(currentAzimuth, azimuth));
  }

  public override dispose(): void {
    window.removeEventListener("keydown", this.onAxisViewKey);

    if (this.domElement) {
      this.domElement.removeEventListener(
        "pointerdown",
        this.onMiddleButtonDown,
      );
      this.domElement.ownerDocument.removeEventListener(
        "pointermove",
        this.onMiddleButtonMove,
      );
      this.domElement.ownerDocument.removeEventListener(
        "pointerup",
        this.onMiddleButtonUp,
      );
    }

    super.dispose();
  }
}

export default BlenderOrbitControls;
