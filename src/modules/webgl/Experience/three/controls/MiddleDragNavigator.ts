import { Camera, MathUtils, MOUSE, Vector3 } from "three";

import type { CursorHandle } from "@components/Cursor/Cursor";
import PointerLockFeature from "@modules/webgl/Experience/three/controls/pointer-lock/PointerLockFeature";
import VirtualCursor from "@modules/webgl/Experience/three/controls/pointer-lock/VirtualCursor";
import KeyBindings, { InputAction } from "@utils/classes/key-bindings";
import { wrapValue } from "@/utils/numbers/math";

type MiddleDragMode = "rotate" | "pan" | "zoom" | "dolly";

type MiddleDragHost = {
  readonly domElement: HTMLElement | SVGElement | null;
  readonly object: Camera;
  readonly target: Vector3;
  rotateSpeed: number;
  zoomSpeed: number;
  enabled: boolean;
  rotateLeft(angle: number): void;
  rotateUp(angle: number): void;
  pan(deltaX: number, deltaY: number): void;
  dollyIn(scale: number): void;
  dollyOut(scale: number): void;
  getDistance(): number;
  update(): boolean;
  onOrbitStart(): void;
};

/**
 * Middle-mouse drag for orbit/pan/zoom/dolly, Blender's own viewport navigation. Plain drag
 * orbits, the other modes come from the modifiers bound to them in {@link KeyBindings}
 * (Shift/Ctrl/Ctrl+Shift by default). Dispatch is handled entirely by this class' own pointer listeners, not
 * `mouseButtons` + `OrbitControls`' native dispatch — that only supports a binary flip (a
 * modifier key swaps a button between two mapped actions), which can't represent four distinct
 * actions on one button.
 *
 * Runs through Pointer Lock so the drag can continue past the screen edge: the real OS cursor is
 * hidden by the lock, and a `VirtualCursor` stands in for it, wrapping at the canvas edge instead
 * of clamping.
 */
class MiddleDragNavigator extends PointerLockFeature {
  public static readonly CONFIG = {
    // ? Drag-based zoom/dolly have no native per-pixel formula to mirror — only the scroll wheel
    // ? does, tuned for its own much larger per-notch deltaY. These are starting points, expect
    // ? to retune by feel once tested with a real mouse.
    zoomDragSensitivity: 0.08,
    dollyDragSensitivity: 0.003,
    dragModes: new Map<string, MiddleDragMode>(
      Object.entries({
        [InputAction.PanDrag]: "pan",
        [InputAction.ZoomDrag]: "zoom",
        [InputAction.DollyDrag]: "dolly",
      } as const),
    ),
  } as const;

  private readonly keyBindings: KeyBindings;

  private dragMode: MiddleDragMode | null = null;
  private pendingDragMode: MiddleDragMode | null = null;
  // ? Canvas-relative, not viewport-relative — wrapping happens within the canvas' own bounds,
  // ? not the whole window. `dragCanvasRect` is a snapshot taken at drag start, used both to
  // ? convert canvas-relative coordinates back to screen coordinates for `VirtualCursor` (which
  // ? is `position: fixed`, i.e. viewport-relative) and as the wrap bounds themselves.
  private readonly dragCursorPosition = { x: 0, y: 0 };
  private dragCanvasRect: DOMRect = new DOMRect();
  private readonly virtualCursor = new VirtualCursor();
  // ? Re-created per drag session so `endDrag` can drop the pointermove/pointerup listeners in
  // ? one call instead of pairing each with its own `removeEventListener`.
  private dragAbortController: AbortController | null = null;

  protected get domElement(): HTMLElement | SVGElement | null {
    return this.host.domElement;
  }

  private readonly onMiddleButtonDown = (event: PointerEvent): void => {
    const { domElement } = this.host;
    if (
      event.button !== MOUSE.MIDDLE ||
      !domElement ||
      !this.host.enabled ||
      this.dragMode
    ) {
      return;
    }

    event.preventDefault();
    this.pendingDragMode = this.resolveDragMode(event);
    this.dragCanvasRect = domElement.getBoundingClientRect();
    this.dragCursorPosition.x = event.clientX - this.dragCanvasRect.left;
    this.dragCursorPosition.y = event.clientY - this.dragCanvasRect.top;

    this.requestLock(() => {
      this.pendingDragMode = null;
    });
  };

  private readonly onDragPointerMove = (event: PointerEvent): void => {
    if (!this.dragMode) return;

    const { movementX, movementY } = event;
    const { dragCanvasRect } = this;

    this.dragCursorPosition.x = wrapValue(
      this.dragCursorPosition.x + movementX,
      dragCanvasRect.width,
    );
    this.dragCursorPosition.y = wrapValue(
      this.dragCursorPosition.y + movementY,
      dragCanvasRect.height,
    );
    this.virtualCursor.setPosition(
      dragCanvasRect.left + this.dragCursorPosition.x,
      dragCanvasRect.top + this.dragCursorPosition.y,
    );

    this.dispatchDrag(this.dragMode, movementX, movementY);
  };

  private readonly onDragPointerUp = (): void => {
    if (!this.dragMode) return;

    document.exitPointerLock();
  };

  /** Drag mode bound to the modifiers held at drag start, orbit when none match. */
  private resolveDragMode(event: PointerEvent): MiddleDragMode {
    const action: InputAction | undefined =
      this.keyBindings.resolveModifierAction(event);
    if (!action) return "rotate";

    // ? A modifier combo bound to a non-drag action (e.g. rebound by hand) also falls back to orbit.
    return MiddleDragNavigator.CONFIG.dragModes.get(action) ?? "rotate";
  }

  constructor(private readonly host: MiddleDragHost) {
    super();

    const keyBindings = KeyBindings.instance;
    if (!keyBindings) throw new Error("KeyBindings instance not found");
    this.keyBindings = keyBindings;

    this.host.domElement?.addEventListener(
      "pointerdown",
      this.onMiddleButtonDown,
      { signal: this.lifetimeSignal },
    );
  }

  public attachCursorHandle(handle: CursorHandle): void {
    this.virtualCursor.attachHandle(handle);
  }

  protected onPointerLockAcquired(): void {
    if (this.pendingDragMode) this.enterDrag();
  }

  protected onPointerLockReleased(): void {
    if (this.dragMode) this.endDrag();
  }

  /**
   * Pointer lock just succeeded. Disables native dispatch — `OrbitControls`' native pointerdown
   * still tries `setPointerCapture` regardless of `mouseButtons`, which throws once the pointer
   * is locked — and shows the `VirtualCursor` where the real cursor was when the drag started.
   */
  private enterDrag(): void {
    if (!this.pendingDragMode) return;

    this.dragMode = this.pendingDragMode;
    this.pendingDragMode = null;
    this.host.enabled = false;
    if (this.dragMode === "rotate") this.host.onOrbitStart();
    this.virtualCursor.show(
      this.dragCanvasRect.left + this.dragCursorPosition.x,
      this.dragCanvasRect.top + this.dragCursorPosition.y,
    );

    const dragAbortController = new AbortController();
    const { signal } = dragAbortController;
    document.addEventListener("pointermove", this.onDragPointerMove, {
      signal,
    });
    document.addEventListener("pointerup", this.onDragPointerUp, { signal });
    this.dragAbortController = dragAbortController;
  }

  private endDrag(): void {
    this.dragMode = null;
    this.host.enabled = true;
    this.virtualCursor.hide();
    this.dragAbortController?.abort();
    this.dragAbortController = null;
  }

  private dispatchDrag(
    mode: MiddleDragMode,
    movementX: number,
    movementY: number,
  ): void {
    switch (mode) {
      case "rotate":
        this.dragRotate(movementX, movementY);
        return;
      case "pan":
        this.host.pan(movementX, movementY);
        return;
      case "zoom":
        this.dragZoom(movementY);
        return;
      case "dolly":
        this.dragDolly(movementY);
        return;
    }
  }

  private dragRotate(movementX: number, movementY: number): void {
    const { domElement } = this.host;
    if (!domElement) return;

    const { clientHeight } = domElement;
    const fullTurn = MathUtils.degToRad(360);

    this.host.rotateLeft(
      (fullTurn * movementX * this.host.rotateSpeed) / clientHeight,
    );
    this.host.rotateUp(
      (fullTurn * movementY * this.host.rotateSpeed) / clientHeight,
    );
  }

  // ? Mirrors the scroll wheel's own dolly-scale formula, just fed a drag delta instead of a
  // ? wheel notch. Moving up (negative movementY) zooms in, matching Blender's Ctrl+MMB feel.
  private dragZoom(movementY: number): void {
    const { zoomDragSensitivity } = MiddleDragNavigator.CONFIG;
    const scale = Math.pow(
      0.95,
      this.host.zoomSpeed * Math.abs(movementY) * zoomDragSensitivity,
    );

    if (movementY < 0) {
      this.host.dollyIn(scale);
    } else if (movementY > 0) {
      this.host.dollyOut(scale);
    }
  }

  /**
   * Translates the camera and its target together along the view direction, distance-to-target
   * held constant — Blender's Dolly. Unlike zoom, there's no pivot to stop at, since the pivot
   * moves with the camera instead of staying fixed.
   */
  private dragDolly(movementY: number): void {
    if (movementY === 0) return;

    const { dollyDragSensitivity } = MiddleDragNavigator.CONFIG;
    const { object: camera, target } = this.host;

    const distance: number = this.host.getDistance();
    const forward: Vector3 = new Vector3()
      .subVectors(target, camera.position)
      .normalize();

    const amount: number = -movementY * distance * dollyDragSensitivity;

    camera.position.addScaledVector(forward, amount);
    target.addScaledVector(forward, amount);

    this.host.update();
  }

  public override destroy(): void {
    super.destroy();
    this.dragAbortController?.abort();
    this.virtualCursor.destroy();
  }
}

export default MiddleDragNavigator;
