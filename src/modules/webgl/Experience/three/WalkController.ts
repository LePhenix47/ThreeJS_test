import { Camera, Euler, MathUtils, MOUSE, Vector3 } from "three";

type WalkHost = {
  readonly object: Camera;
  target: Vector3;
  readonly domElement: HTMLElement | SVGElement | null;
  enabled: boolean;
  getDistance(): number;
  update(deltaTime?: number | null): boolean;
};

/**
 * Shift+F Walk/Fly: pointer-locked mouselook + WASD, confirm/cancel on click. Takes over the
 * camera's transform directly (free-look has no orbit target), so callers must route `update()`
 * through `tick()` while `isActive` instead of running their own orbit math.
 *
 * Movement/look keys are read by `event.code`, not `event.key` — AZERTY and other non-QWERTY
 * layouts print different characters on the physical WASD key, but `code` tracks physical
 * position, so ZQSD-habituated and QWERTY users alike get the keys they expect.
 */
class WalkController {
  public static readonly CONFIG = {
    // ? Units/second and radians/pixel — both starting guesses, depend on scene scale and feel,
    // ? expect to retune once tested.
    walkSpeed: 4,
    walkLookSensitivity: 0.0025,
    walkMoveCodes: new Set(["KeyW", "KeyA", "KeyS", "KeyD"]),
  } as const;

  private active = false;
  private pendingWalk = false;
  private walkYaw = 0;
  private walkPitch = 0;
  private preWalkDistance = 0;
  private readonly preWalkPosition = new Vector3();
  // ? Default true so Esc/blur/toggle-key exits (none of which go through `onWalkClick`) keep
  // ? the walked-to position, matching this feature's original exit behavior.
  private pendingWalkExitConfirm = true;
  private readonly walkKeysPressed = new Set<string>();
  private readonly lifetimeAbortController = new AbortController();
  // ? Re-created per walk session so `exitWalk` can drop all four of these listeners in one
  // ? call instead of pairing each with its own `removeEventListener`.
  private walkAbortController: AbortController | null = null;

  private readonly onWalkToggleKey = (event: KeyboardEvent): void => {
    if (event.code !== "KeyF" || !event.shiftKey || !this.host.domElement) {
      return;
    }

    event.preventDefault();

    if (this.active) {
      document.exitPointerLock();
      return;
    }

    if (!this.host.enabled) return;
    this.pendingWalk = true;

    // ? Rejects in a few real cases (no preceding user gesture, Firefox's brief cooldown after
    // ? an Esc exit) — `active` only flips once `pointerlockchange` actually confirms the lock,
    // ? so a rejection here just leaves orbit mode untouched instead of a broken state.
    this.host.domElement.requestPointerLock()?.catch(() => {
      console.warn("WalkController: pointer lock request was denied.");
      this.pendingWalk = false;
    });
  };

  private readonly onPointerLockChange = (): void => {
    const isLocked: boolean =
      document.pointerLockElement === this.host.domElement;

    if (isLocked) {
      if (this.pendingWalk) this.enterWalk();
      this.pendingWalk = false;
      return;
    }

    if (this.active) this.exitWalk(this.pendingWalkExitConfirm);
  };

  private readonly onWalkPointerMove = (event: PointerEvent): void => {
    const { walkLookSensitivity } = WalkController.CONFIG;
    const { movementX, movementY } = event;

    // ? Stops just short of straight up/down — exact ±90° is this basis' singularity, same
    // ? reason OrbitControls keeps its own polar angle a hair off the poles.
    const maxPitch: number = MathUtils.degToRad(90) - 0.01;

    this.walkYaw -= movementX * walkLookSensitivity;
    this.walkPitch = Math.max(
      -maxPitch,
      Math.min(maxPitch, this.walkPitch - movementY * walkLookSensitivity),
    );

    this.host.object.quaternion.setFromEuler(
      new Euler(this.walkPitch, this.walkYaw, 0, "YXZ"),
    );
  };

  private readonly onWalkMoveKeyDown = (event: KeyboardEvent): void => {
    if (!WalkController.CONFIG.walkMoveCodes.has(event.code)) return;

    this.walkKeysPressed.add(event.code);
  };

  private readonly onWalkMoveKeyUp = (event: KeyboardEvent): void => {
    this.walkKeysPressed.delete(event.code);
  };

  /**
   * Left click confirms the walk (keeps the flown-to position), right click cancels it (snaps
   * back to wherever the camera was before walking started), matching Blender's own Walk/Fly
   * confirm/cancel convention. Middle click is a no-op — it's already spoken for by the drag
   * navigator, which doesn't run while walking.
   */
  private readonly onWalkClick = (event: PointerEvent): void => {
    if (event.button === MOUSE.MIDDLE) return;

    event.preventDefault();
    this.pendingWalkExitConfirm = event.button === MOUSE.LEFT;
    document.exitPointerLock();
  };

  constructor(private readonly host: WalkHost) {
    const { signal } = this.lifetimeAbortController;

    window.addEventListener("keydown", this.onWalkToggleKey, { signal });
    document.addEventListener("pointerlockchange", this.onPointerLockChange, {
      signal,
    });
  }

  public get isActive(): boolean {
    return this.active;
  }

  /**
   * Pointer lock just succeeded — captures the camera's current look direction as this
   * feature's own yaw/pitch (free-look has no orbit target, so it can't derive this from
   * `getPolarAngle`/`getAzimuthalAngle`) and starts listening for mouselook + movement. Disables
   * native dispatch (`enabled`) rather than just this class' own listeners — native still tries
   * to `setPointerCapture` on any pointerdown regardless of `mouseButtons`, which throws while
   * the pointer is locked.
   */
  private enterWalk(): void {
    this.active = true;
    this.host.enabled = false;
    this.preWalkDistance = this.host.getDistance();
    this.preWalkPosition.copy(this.host.object.position);
    this.pendingWalkExitConfirm = true;

    const { x, y } = new Euler().setFromQuaternion(
      this.host.object.quaternion,
      "YXZ",
    );
    this.walkPitch = x;
    this.walkYaw = y;

    this.walkKeysPressed.clear();

    const walkAbortController = new AbortController();
    const { signal } = walkAbortController;
    document.addEventListener("pointermove", this.onWalkPointerMove, {
      signal,
    });
    document.addEventListener("keydown", this.onWalkMoveKeyDown, { signal });
    document.addEventListener("keyup", this.onWalkMoveKeyUp, { signal });
    document.addEventListener("pointerdown", this.onWalkClick, { signal });
    this.walkAbortController = walkAbortController;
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
    this.active = false;
    this.host.enabled = true;
    this.walkAbortController?.abort();
    this.walkAbortController = null;
    this.walkKeysPressed.clear();

    if (!confirm) {
      this.host.object.position.copy(this.preWalkPosition);
      this.host.update();
      return;
    }

    const forward: Vector3 = new Vector3(0, 0, -1).applyQuaternion(
      this.host.object.quaternion,
    );
    this.host.target
      .copy(this.host.object.position)
      .addScaledVector(forward, this.preWalkDistance);

    this.host.update();
  }

  // ? Forward/back follows the full look direction (pitch included), so looking up/down and
  // ? moving forward climbs/descends — free-fly, not ground-walking. Strafe stays yaw-only;
  // ? tilting sideways movement with pitch would feel wrong even in free-fly.
  public tick(deltaSeconds: number): void {
    const { walkSpeed } = WalkController.CONFIG;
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
    this.host.object.position.add(moveDirection);
  }

  public destroy(): void {
    this.lifetimeAbortController.abort();
    this.walkAbortController?.abort();
  }
}

export default WalkController;
