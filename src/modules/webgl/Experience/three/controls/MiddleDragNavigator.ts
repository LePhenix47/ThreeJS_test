import { Camera, MathUtils, MOUSE, Vector3 } from "three";

import type { CursorHandle } from "@components/Cursor/Cursor";
import PointerLockFeature from "@modules/webgl/Experience/three/controls/pointer-lock/PointerLockFeature";
import VirtualCursor from "@modules/webgl/Experience/three/controls/pointer-lock/VirtualCursor";
import { wrapValue } from "@/utils/numbers/math";
import KeyBindings, { InputAction } from "@utils/classes/key-bindings";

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
 * Blender's middle-mouse navigation: plain drag orbits, the modifiers bound in {@link KeyBindings}
 * pan/zoom/dolly (Shift/Ctrl/Ctrl+Shift by default).
 *
 * The drag runs under pointer lock so it never hits the screen edge. A `VirtualCursor` replaces
 * the hidden OS cursor and wraps around the canvas instead.
 */
class MiddleDragNavigator extends PointerLockFeature {
  public static readonly CONFIG = {
    // ? Tuned by feel, the scroll wheel's own factors expect much bigger deltas than a drag.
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
  private readonly virtualCursor = new VirtualCursor();

  private dragMode: MiddleDragMode | null = null;
  // ? Mode picked on pointerdown, applied once the lock is granted.
  private pendingDragMode: MiddleDragMode | null = null;

  // ? Canvas bounds at drag start, the virtual cursor wraps inside them.
  private canvasRect: DOMRect = new DOMRect();
  // ? Virtual cursor position relative to the canvas' top-left corner.
  private readonly cursorPosition = { x: 0, y: 0 };

  // ? One controller per drag, aborting it removes both drag listeners at once.
  private dragAbortController: AbortController | null = null;

  protected get domElement(): HTMLElement | SVGElement | null {
    return this.host.domElement;
  }

  private get camera(): Camera {
    return this.host.object;
  }

  // ? The `Cursor` component is `position: fixed`, so it wants viewport coordinates.
  private get cursorClientX(): number {
    return this.canvasRect.left + this.cursorPosition.x;
  }

  private get cursorClientY(): number {
    return this.canvasRect.top + this.cursorPosition.y;
  }

  constructor(private readonly host: MiddleDragHost) {
    super();

    const keyBindings = KeyBindings.instance;
    if (!keyBindings) throw new Error("KeyBindings instance not found");
    this.keyBindings = keyBindings;

    this.domElement?.addEventListener("pointerdown", this.onPointerDown, {
      signal: this.lifetimeSignal,
    });
  }

  /** Forwards the React `Cursor` handle to the virtual cursor. */
  public attachCursorHandle(handle: CursorHandle): void {
    this.virtualCursor.attachHandle(handle);
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (event.button !== MOUSE.MIDDLE) return;

    const { domElement } = this;
    if (!domElement || !this.host.enabled || this.dragMode) return;

    event.preventDefault();

    const { clientX, clientY } = event;
    this.pendingDragMode = this.resolveDragMode(event);
    this.canvasRect = domElement.getBoundingClientRect();
    this.cursorPosition.x = clientX - this.canvasRect.left;
    this.cursorPosition.y = clientY - this.canvasRect.top;

    this.requestLock(() => {
      this.pendingDragMode = null;
    });
  };

  private onDragPointerMove = ({
    movementX,
    movementY,
  }: PointerEvent): void => {
    if (!this.dragMode) return;

    const { width, height } = this.canvasRect;
    this.cursorPosition.x = wrapValue(this.cursorPosition.x + movementX, width);
    this.cursorPosition.y = wrapValue(
      this.cursorPosition.y + movementY,
      height,
    );
    this.virtualCursor.setPosition(this.cursorClientX, this.cursorClientY);

    this.dispatchDrag(this.dragMode, movementX, movementY);
  };

  private onDragPointerUp = (): void => {
    if (!this.dragMode) return;

    document.exitPointerLock();
  };

  protected onPointerLockAcquired(): void {
    if (this.pendingDragMode) this.startDrag(this.pendingDragMode);
  }

  protected onPointerLockReleased(): void {
    if (this.dragMode) this.endDrag();
  }

  /** Drag mode bound to the modifiers held at drag start, orbit when none match. */
  private resolveDragMode(event: PointerEvent): MiddleDragMode {
    const action: InputAction | undefined =
      this.keyBindings.resolveModifierAction(event);
    if (!action) return "rotate";

    // ? A modifier combo bound to a non-drag action (e.g. rebound by hand) also falls back to orbit.
    return MiddleDragNavigator.CONFIG.dragModes.get(action) ?? "rotate";
  }

  /** Shows the virtual cursor where the real one was, then starts listening to the mouse. */
  private startDrag(mode: MiddleDragMode): void {
    this.dragMode = mode;
    this.pendingDragMode = null;
    // ? Also stops OrbitControls' own pointerdown, which calls `setPointerCapture` and throws while locked.
    this.host.enabled = false;

    if (mode === "rotate") this.host.onOrbitStart();
    this.virtualCursor.show(this.cursorClientX, this.cursorClientY);

    this.dragAbortController = new AbortController();
    const { signal } = this.dragAbortController;
    document.addEventListener("pointermove", this.onDragPointerMove, {
      signal,
    });
    document.addEventListener("pointerup", this.onDragPointerUp, { signal });
  }

  private endDrag(): void {
    this.dragMode = null;
    this.host.enabled = true;
    this.virtualCursor.hide();
    this.dragAbortController?.abort();
    this.dragAbortController = null;
  }

  /** Runs the drag mode's camera move for one pointermove. */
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

  /** Same formula as OrbitControls' own drag: dragging the full canvas height turns 360°. */
  private dragRotate(movementX: number, movementY: number): void {
    const { domElement } = this;
    if (!domElement) return;

    const { clientHeight } = domElement;
    const { rotateSpeed } = this.host;
    const fullTurn: number = MathUtils.degToRad(360);

    this.host.rotateLeft((fullTurn * movementX * rotateSpeed) / clientHeight);
    this.host.rotateUp((fullTurn * movementY * rotateSpeed) / clientHeight);
  }

  /** Same scaling as OrbitControls' scroll wheel, fed the drag distance instead of a wheel notch. */
  private dragZoom(movementY: number): void {
    if (movementY === 0) return;

    const { zoomDragSensitivity } = MiddleDragNavigator.CONFIG;
    const scale: number = Math.pow(
      0.95,
      this.host.zoomSpeed * Math.abs(movementY) * zoomDragSensitivity,
    );

    // ? Dragging up zooms in, like Blender's Ctrl+MMB.
    if (movementY < 0) {
      this.host.dollyIn(scale);
      return;
    }

    this.host.dollyOut(scale);
  }

  /** Moves the camera and its target forward/back together, so the distance between them never changes. */
  private dragDolly(movementY: number): void {
    if (movementY === 0) return;

    const { dollyDragSensitivity } = MiddleDragNavigator.CONFIG;
    const { target } = this.host;
    const { position } = this.camera;

    const forward: Vector3 = new Vector3()
      .subVectors(target, position)
      .normalize();
    const amount: number =
      -movementY * this.host.getDistance() * dollyDragSensitivity;

    position.addScaledVector(forward, amount);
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
