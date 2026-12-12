import { Camera, Euler, Vector3 } from "three";
import { OrbitControls } from "three/examples/jsm/Addons.js";

import VirtualCursor from "@modules/webgl/Experience/three/VirtualCursor";
import { shortestAngleDelta, wrapValue } from "@/utils/numbers/math";

type AxisView = {
  readonly azimuth: number | null;
  readonly polar: number;
};

type MiddleDragMode = "rotate" | "pan" | "zoom" | "dolly";

/**
 * `OrbitControls` with Blender's viewport navigation layered on top: middle-mouse drag for
 * orbit/pan/zoom/dolly (plain/Shift/Ctrl/Shift+Ctrl), numpad axis-snap views, and Shift+F for
 * Walk (pointer-locked mouselook + WASD). Built on `OrbitControls`' public API (`pan`,
 * `rotateLeft`, `rotateUp`, `dollyIn`, `dollyOut`, `getPolarAngle`, `getAzimuthalAngle`,
 * `getDistance`, `object`, `target`) — no private internals touched, so it stays stable across
 * three.js upgrades.
 *
 * The middle button's dispatch is handled entirely by this class' own pointer listeners, not
 * `mouseButtons` + `OrbitControls`' native dispatch. That dispatch only supports a binary flip
 * (a modifier key swaps a button between two mapped actions), which can't represent four distinct
 * actions on one button.
 *
 * Walk takes over the camera's transform directly (free-look has no orbit target), so while
 * walking this class' own `update()` skips `OrbitControls`' orbit math entirely rather than
 * fighting it. Movement/look keys are read by `event.code`, not `event.key` — AZERTY and other
 * non-QWERTY layouts print different characters on the physical WASD key, but `code` tracks
 * physical position, so ZQSD-habituated and QWERTY users alike get the keys they expect.
 *
 * Middle-drag also runs through Pointer Lock, same as Walk, so the mouse can drag infinitely
 * without hitting the screen edge — the real OS cursor is hidden by the lock, and a `VirtualCursor`
 * stands in for it, wrapping to the opposite edge instead of clamping. Both features share one
 * `pointerlockchange` listener, so `lockIntent` records which of the two requested the lock.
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
    // ? Units/second and radians/pixel — both starting guesses, depend on scene scale and feel,
    // ? expect to retune once tested.
    walkSpeed: 4,
    walkLookSensitivity: 0.0025,
    walkMoveCodes: new Set(["KeyW", "KeyA", "KeyS", "KeyD"]),
  } as const;

  private dragMode: MiddleDragMode | null = null;
  private pendingDragMode: MiddleDragMode | null = null;
  // ? Canvas-relative, not viewport-relative — wrapping happens within the canvas' own bounds,
  // ? not the whole window. `dragCanvasRect` is a snapshot taken at drag start, used both to
  // ? convert canvas-relative coordinates back to screen coordinates for `VirtualCursor` (which
  // ? is `position: fixed`, i.e. viewport-relative) and as the wrap bounds themselves.
  private readonly dragCursorPosition = { x: 0, y: 0 };
  private dragCanvasRect: DOMRect = new DOMRect();
  private readonly virtualCursor = new VirtualCursor();

  // ? Which feature asked for Pointer Lock — set right before `requestPointerLock()`, read once
  // ? in `onPointerLockChange` to route to the matching `enter*` call. Walk and drag can't be
  // ? requested at the same time, but both share this one lock and its one change listener.
  private lockIntent: "walk" | "drag" | null = null;

  private isWalking = false;
  private walkYaw = 0;
  private walkPitch = 0;
  private preWalkDistance = 0;
  private readonly preWalkPosition = new Vector3();
  // ? Default true so Esc/blur/toggle-key exits (none of which go through `onWalkClick`) keep
  // ? the walked-to position, matching this class' original exit behavior.
  private pendingWalkExitConfirm = true;
  private readonly walkKeysPressed = new Set<string>();

  private readonly onAxisViewKey = (event: KeyboardEvent): void => {
    if (this.isWalking) return;

    const key: string = event.ctrlKey ? `Ctrl+${event.code}` : event.code;

    const view: AxisView | undefined =
      BlenderOrbitControls.CONFIG.axisViews.get(key);
    if (!view) return;

    event.preventDefault();
    this.snapToAxisView(view);
  };

  private readonly onMiddleButtonDown = (event: PointerEvent): void => {
    if (
      event.button !== 1 ||
      !this.domElement ||
      this.isWalking ||
      this.dragMode
    ) {
      return;
    }

    event.preventDefault();
    this.pendingDragMode = BlenderOrbitControls.resolveDragMode(event);
    this.dragCanvasRect = this.domElement.getBoundingClientRect();
    this.dragCursorPosition.x = event.clientX - this.dragCanvasRect.left;
    this.dragCursorPosition.y = event.clientY - this.dragCanvasRect.top;
    this.lockIntent = "drag";

    this.domElement.requestPointerLock()?.catch(() => {
      console.warn("BlenderOrbitControls: pointer lock request was denied.");
      this.pendingDragMode = null;
      this.lockIntent = null;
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

    const dragHandlers: Record<MiddleDragMode, () => void> = {
      rotate: () => this.dragRotate(movementX, movementY),
      pan: () => super.pan(movementX, movementY),
      zoom: () => this.dragZoom(movementY),
      dolly: () => this.dragDolly(movementY),
    };

    dragHandlers[this.dragMode]();
  };

  private readonly onDragPointerUp = (): void => {
    if (!this.dragMode) return;

    document.exitPointerLock();
  };

  private readonly onWalkToggleKey = (event: KeyboardEvent): void => {
    if (event.code !== "KeyF" || !event.shiftKey || !this.domElement) return;

    event.preventDefault();

    if (this.isWalking) {
      document.exitPointerLock();
      return;
    }

    this.lockIntent = "walk";

    // ? Rejects in a few real cases (no preceding user gesture, Firefox's brief cooldown after
    // ? an Esc exit) — `isWalking` only flips once `pointerlockchange` actually confirms the
    // ? lock, so a rejection here just leaves orbit mode untouched instead of a broken state.
    this.domElement.requestPointerLock()?.catch(() => {
      console.warn("BlenderOrbitControls: pointer lock request was denied.");
      this.lockIntent = null;
    });
  };

  private readonly onPointerLockChange = (): void => {
    const isLocked: boolean = document.pointerLockElement === this.domElement;

    if (isLocked) {
      if (this.lockIntent === "walk") this.enterWalk();
      if (this.lockIntent === "drag") this.enterDrag();
      this.lockIntent = null;
      return;
    }

    if (this.isWalking) this.exitWalk(this.pendingWalkExitConfirm);
    if (this.dragMode) this.endDrag();
  };

  private readonly onWalkPointerMove = (event: PointerEvent): void => {
    const { walkLookSensitivity } = BlenderOrbitControls.CONFIG;
    const { movementX, movementY } = event;

    // ? Stops just short of straight up/down — exact ±90° is this basis' singularity, same
    // ? reason OrbitControls keeps its own polar angle a hair off the poles.
    const maxPitch: number = Math.PI / 2 - 0.01;

    this.walkYaw -= movementX * walkLookSensitivity;
    this.walkPitch = Math.max(
      -maxPitch,
      Math.min(maxPitch, this.walkPitch - movementY * walkLookSensitivity),
    );

    this.object.quaternion.setFromEuler(
      new Euler(this.walkPitch, this.walkYaw, 0, "YXZ"),
    );
  };

  private readonly onWalkMoveKeyDown = (event: KeyboardEvent): void => {
    if (!BlenderOrbitControls.CONFIG.walkMoveCodes.has(event.code)) return;

    this.walkKeysPressed.add(event.code);
  };

  private readonly onWalkMoveKeyUp = (event: KeyboardEvent): void => {
    this.walkKeysPressed.delete(event.code);
  };

  /**
   * Left click confirms the walk (keeps the flown-to position), right click cancels it (snaps
   * back to wherever the camera was before walking started), matching Blender's own Walk/Fly
   * confirm/cancel convention. Middle click is a no-op — it's already spoken for by the orbit
   * drag modes, but those don't apply while walking.
   */
  private readonly onWalkClick = (event: PointerEvent): void => {
    if (event.button === 1) return;

    event.preventDefault();
    this.pendingWalkExitConfirm = event.button === 0;
    document.exitPointerLock();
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
    this.setWalkBindings();
  }

  private setBlenderKeyBindings(): void {
    window.addEventListener("keydown", this.onAxisViewKey);
  }

  private setMiddleButtonBindings(): void {
    if (!this.domElement) return;

    this.domElement.addEventListener("pointerdown", this.onMiddleButtonDown);
  }

  private setWalkBindings(): void {
    window.addEventListener("keydown", this.onWalkToggleKey);
    document.addEventListener("pointerlockchange", this.onPointerLockChange);
  }

  /**
   * Pointer lock just succeeded — captures the camera's current look direction as the walk
   * state's own yaw/pitch (free-look has no orbit target, so it can't derive this from
   * `getPolarAngle`/`getAzimuthalAngle` the way the rest of this class does) and starts listening
   * for mouselook + movement. Disables native dispatch (`enabled`) rather than just this class'
   * own listeners — native still tries to `setPointerCapture` on any pointerdown regardless of
   * `mouseButtons`, which throws while the pointer is locked.
   */
  private enterWalk(): void {
    this.isWalking = true;
    this.enabled = false;
    this.preWalkDistance = super.getDistance();
    this.preWalkPosition.copy(this.object.position);
    this.pendingWalkExitConfirm = true;

    const { x, y } = new Euler().setFromQuaternion(
      this.object.quaternion,
      "YXZ",
    );
    this.walkPitch = x;
    this.walkYaw = y;

    this.walkKeysPressed.clear();
    document.addEventListener("pointermove", this.onWalkPointerMove);
    document.addEventListener("keydown", this.onWalkMoveKeyDown);
    document.addEventListener("keyup", this.onWalkMoveKeyUp);
    document.addEventListener("pointerdown", this.onWalkClick);
  }

  /**
   * Pointer lock just ended, whether from a confirm/cancel click, Esc, or losing focus.
   *
   * Confirmed: re-targets the orbit pivot to in front of wherever walking left the camera, at
   * the same distance it had before walking — otherwise the next orbit `update()` would snap
   * the camera back to the stale pre-walk target/spherical state instead of picking up from here.
   *
   * Cancelled: restores the pre-walk position. `target`/`_spherical` were never touched during
   * the walk, so putting the camera back where it started and calling `update()` re-derives the
   * exact original orientation on its own, no need to cache/restore the quaternion separately.
   */
  private exitWalk(confirm: boolean): void {
    this.isWalking = false;
    this.enabled = true;

    document.removeEventListener("pointermove", this.onWalkPointerMove);
    document.removeEventListener("keydown", this.onWalkMoveKeyDown);
    document.removeEventListener("keyup", this.onWalkMoveKeyUp);
    document.removeEventListener("pointerdown", this.onWalkClick);
    this.walkKeysPressed.clear();

    if (!confirm) {
      this.object.position.copy(this.preWalkPosition);
      this.update();
      return;
    }

    const forward: Vector3 = new Vector3(0, 0, -1).applyQuaternion(
      this.object.quaternion,
    );
    this.target
      .copy(this.object.position)
      .addScaledVector(forward, this.preWalkDistance);

    this.update();
  }

  /**
   * Pointer lock just succeeded for a middle-drag. Disables native dispatch for the same reason
   * Walk does — `setPointerCapture` can throw once the pointer is locked — and shows the
   * `VirtualCursor` at wherever the real cursor was when the drag started, standing in for it.
   */
  private enterDrag(): void {
    if (!this.pendingDragMode) return;

    this.dragMode = this.pendingDragMode;
    this.pendingDragMode = null;
    this.enabled = false;
    this.virtualCursor.show(
      this.dragCanvasRect.left + this.dragCursorPosition.x,
      this.dragCanvasRect.top + this.dragCursorPosition.y,
    );

    document.addEventListener("pointermove", this.onDragPointerMove);
    document.addEventListener("pointerup", this.onDragPointerUp);
  }

  private endDrag(): void {
    this.dragMode = null;
    this.enabled = true;
    this.virtualCursor.hide();

    document.removeEventListener("pointermove", this.onDragPointerMove);
    document.removeEventListener("pointerup", this.onDragPointerUp);
  }

  // ? Forward/back follows the full look direction (pitch included), so looking up/down and
  // ? moving forward climbs/descends — free-fly, not ground-walking. Strafe stays yaw-only;
  // ? tilting sideways movement with pitch would feel wrong even in free-fly.
  private tickWalk(deltaSeconds: number): void {
    const { walkSpeed } = BlenderOrbitControls.CONFIG;
    const { walkKeysPressed, walkYaw, walkPitch } = this;
    if (walkKeysPressed.size === 0) return;

    const lookDirection: Euler = new Euler(walkPitch, walkYaw, 0, "YXZ");
    const yawOnly: Euler = new Euler(0, walkYaw, 0, "YXZ");
    const forward: Vector3 = new Vector3(0, 0, -1).applyEuler(lookDirection);
    const right: Vector3 = new Vector3(1, 0, 0).applyEuler(yawOnly);

    const moveDirection: Vector3 = new Vector3();
    if (walkKeysPressed.has("KeyW")) moveDirection.add(forward);
    if (walkKeysPressed.has("KeyS")) moveDirection.sub(forward);
    if (walkKeysPressed.has("KeyD")) moveDirection.add(right);
    if (walkKeysPressed.has("KeyA")) moveDirection.sub(right);

    if (moveDirection.lengthSq() === 0) return;

    moveDirection.normalize().multiplyScalar(walkSpeed * deltaSeconds);
    this.object.position.add(moveDirection);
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
   * numpad views. `rotateLeft`/`rotateUp` already recompute position + call `update()`
   * themselves, applied instantly or eased depending on `enableDamping`, so no extra tweening
   * is needed either way.
   */
  private snapToAxisView({ azimuth, polar }: AxisView): void {
    const currentPolar: number = super.getPolarAngle();
    super.rotateUp(-(polar - currentPolar));

    if (azimuth === null) return;

    const currentAzimuth: number = super.getAzimuthalAngle();
    super.rotateLeft(-shortestAngleDelta(currentAzimuth, azimuth));
  }

  /**
   * While walking, the free-look camera transform is driven directly by `tickWalk` instead of
   * `OrbitControls`' own orbit-around-a-target math — the two models are mutually exclusive, a
   * camera can't be mid-orbit and mid-walk at once.
   */
  public override update(deltaTime?: number | null): boolean {
    if (this.isWalking) {
      this.tickWalk(deltaTime ?? 0);
      return true;
    }

    return super.update(deltaTime);
  }

  public override dispose(): void {
    window.removeEventListener("keydown", this.onAxisViewKey);
    window.removeEventListener("keydown", this.onWalkToggleKey);
    document.removeEventListener("pointerlockchange", this.onPointerLockChange);
    document.removeEventListener("pointermove", this.onWalkPointerMove);
    document.removeEventListener("keydown", this.onWalkMoveKeyDown);
    document.removeEventListener("keyup", this.onWalkMoveKeyUp);
    document.removeEventListener("pointerdown", this.onWalkClick);
    document.removeEventListener("pointermove", this.onDragPointerMove);
    document.removeEventListener("pointerup", this.onDragPointerUp);
    this.virtualCursor.destroy();

    if (this.domElement) {
      this.domElement.removeEventListener(
        "pointerdown",
        this.onMiddleButtonDown,
      );
    }

    super.dispose();
  }
}

export default BlenderOrbitControls;
