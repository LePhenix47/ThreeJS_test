import { Camera, Euler, MathUtils, MOUSE, Vector3 } from "three";

import PointerLockFeature from "@modules/webgl/Experience/three/controls/pointer-lock/PointerLockFeature";
import KeyBindings, { InputAction } from "@utils/classes/key-bindings";

type WalkHost = {
  readonly object: Camera;
  target: Vector3;
  readonly domElement: HTMLElement | SVGElement | null;
  enabled: boolean;
  getDistance(): number;
  update(deltaTime?: number | null): boolean;
};

/**
 * Blender's Walk mode (Shift+F): mouselook + WASD under pointer lock. Left click keeps the new
 * position, right click goes back. While active, the host calls `tick()` instead of orbiting.
 */
class WalkController extends PointerLockFeature {
  public static readonly CONFIG = {
    defaultWalkSpeed: 4, // ? Units per second
    // ? Each Numpad +/- press multiplies/divides the speed by this, same as Blender.
    walkSpeedStep: 1.1,
    lookSensitivity: 0.0025, // ? Radians per pixel
    // ? Just short of straight up/down, where yaw and pitch stop being distinguishable.
    maxPitch: MathUtils.degToRad(90) - 0.01,
  } as const;

  private readonly keyBindings: KeyBindings;

  private active = false;
  private isLockPending = false;
  private yaw = 0;
  private pitch = 0;
  // ? Kept from one walk to the next like Blender, back to the default on page reload.
  private walkSpeed: number = WalkController.CONFIG.defaultWalkSpeed;

  // ? Saved on entry, to restore on cancel and to place the orbit target on confirm.
  private readonly preWalkPosition = new Vector3();
  private preWalkDistance = 0;
  // ? Esc, focus loss and the toggle key don't click, they keep the position like a left click.
  private keepWalkedPosition = true;

  // ? One controller per walk, aborting it removes both walk listeners at once.
  private walkAbortController: AbortController | null = null;

  public get isActive(): boolean {
    return this.active;
  }

  protected get domElement(): HTMLElement | SVGElement | null {
    return this.host.domElement;
  }

  private get camera(): Camera {
    return this.host.object;
  }

  constructor(private readonly host: WalkHost) {
    super();

    const keyBindings = KeyBindings.instance;
    if (!keyBindings) throw new Error("KeyBindings instance not found");
    this.keyBindings = keyBindings;

    this.keyBindings.on(InputAction.ToggleWalk, this.onToggleWalk);
    this.keyBindings.on(InputAction.WalkSpeedUp, this.onWalkSpeedUp);
    this.keyBindings.on(InputAction.WalkSpeedDown, this.onWalkSpeedDown);
  }

  private onToggleWalk = (): void => {
    if (!this.domElement) return;

    if (this.active) {
      document.exitPointerLock();
      return;
    }

    if (!this.host.enabled) return;

    // ? The browser can refuse the lock (no recent user gesture, Firefox cooldown after Esc).
    // ? Walk only starts once the lock is confirmed, so a refusal changes nothing.
    this.isLockPending = true;
    this.requestLock(() => {
      this.isLockPending = false;
    });
  };

  private onWalkSpeedUp = (): void => {
    if (!this.active) return;

    this.walkSpeed *= WalkController.CONFIG.walkSpeedStep;
  };

  private onWalkSpeedDown = (): void => {
    if (!this.active) return;

    this.walkSpeed /= WalkController.CONFIG.walkSpeedStep;
  };

  private onPointerMove = ({ movementX, movementY }: PointerEvent): void => {
    const { lookSensitivity, maxPitch } = WalkController.CONFIG;

    this.yaw -= movementX * lookSensitivity;
    this.pitch = MathUtils.clamp(
      this.pitch - movementY * lookSensitivity,
      -maxPitch,
      maxPitch,
    );

    this.camera.quaternion.setFromEuler(
      new Euler(this.pitch, this.yaw, 0, "YXZ"),
    );
  };

  /** Left click confirms, right click cancels, middle click does nothing (Blender's convention). */
  private onPointerDown = (event: PointerEvent): void => {
    const { button } = event;
    if (button === MOUSE.MIDDLE) return;

    event.preventDefault();
    this.keepWalkedPosition = button === MOUSE.LEFT;
    document.exitPointerLock();
  };

  protected onPointerLockAcquired(): void {
    if (this.isLockPending) this.enterWalk();
    this.isLockPending = false;
  }

  protected onPointerLockReleased(): void {
    if (this.active) this.exitWalk();
  }

  /** Saves where the camera is, reads its yaw/pitch, then starts listening to the mouse. */
  private enterWalk(): void {
    this.active = true;
    // ? Also stops OrbitControls' own pointerdown, which calls `setPointerCapture` and throws while locked.
    this.host.enabled = false;

    this.preWalkPosition.copy(this.camera.position);
    this.preWalkDistance = this.host.getDistance();
    this.keepWalkedPosition = true;

    const { x, y } = new Euler().setFromQuaternion(
      this.camera.quaternion,
      "YXZ",
    );
    this.pitch = x;
    this.yaw = y;

    this.walkAbortController = new AbortController();
    const { signal } = this.walkAbortController;
    document.addEventListener("pointermove", this.onPointerMove, { signal });
    document.addEventListener("pointerdown", this.onPointerDown, { signal });
  }

  /** Stops listening, then either keeps the walked-to position or puts the camera back. */
  private exitWalk(): void {
    this.active = false;
    this.host.enabled = true;
    this.walkAbortController?.abort();
    this.walkAbortController = null;

    if (!this.keepWalkedPosition) {
      // ? The orbit target never moved, so `update()` rebuilds the old orientation from the old position.
      this.camera.position.copy(this.preWalkPosition);
      this.host.update();
      return;
    }

    // ? Moves the orbit target in front of the camera, or the next orbit would jump back to the old one.
    const forward: Vector3 = new Vector3(0, 0, -1).applyQuaternion(
      this.camera.quaternion,
    );
    this.host.target
      .copy(this.camera.position)
      .addScaledVector(forward, this.preWalkDistance);
    this.host.update();
  }

  /** Moves the camera with the held movement keys, call it every frame while `isActive`. */
  public tick(deltaSeconds: number): void {
    const { yaw, pitch, walkSpeed, keyBindings } = this;

    const isMovingForward: boolean = keyBindings.isHeld(
      InputAction.MoveForward,
    );
    const isMovingBack: boolean = keyBindings.isHeld(InputAction.MoveBack);
    const isMovingRight: boolean = keyBindings.isHeld(InputAction.MoveRight);
    const isMovingLeft: boolean = keyBindings.isHeld(InputAction.MoveLeft);

    // ? Forward follows the pitch too (looking up and walking forward climbs), strafing stays level.
    const forward: Vector3 = new Vector3(0, 0, -1).applyEuler(
      new Euler(pitch, yaw, 0, "YXZ"),
    );
    const right: Vector3 = new Vector3(1, 0, 0).applyEuler(
      new Euler(0, yaw, 0, "YXZ"),
    );

    const moveDirection = new Vector3();
    if (isMovingForward) moveDirection.add(forward);
    if (isMovingBack) moveDirection.sub(forward);
    if (isMovingRight) moveDirection.add(right);
    if (isMovingLeft) moveDirection.sub(right);

    // ? No key held, or opposite keys cancelling out.
    if (moveDirection.lengthSq() === 0) return;

    moveDirection.normalize().multiplyScalar(walkSpeed * deltaSeconds);
    this.camera.position.add(moveDirection);
  }

  public override destroy(): void {
    super.destroy();
    this.walkAbortController?.abort();
    this.keyBindings.off(InputAction.ToggleWalk);
    this.keyBindings.off(InputAction.WalkSpeedUp);
    this.keyBindings.off(InputAction.WalkSpeedDown);
  }
}

export default WalkController;
