import * as THREE from "three";

import type KeyBindings from "../KeyBindings";
import PointerLockFeature from "./PointerLockFeature";

type WalkHost = {
  readonly object: THREE.Camera;
  target: THREE.Vector3;
  readonly domElement: HTMLElement | SVGElement | null;
  enabled: boolean;
  getDistance(): number;
  update(deltaTime?: number | null): boolean;
  onWalkStart(): void;
  onWalkEnd(confirmed: boolean): void;
};

export type WalkSettings = {
  speed: number; // ? Units per second, speed up/down keys change it too
  speedStep: number; // ? Each speed up/down multiplies/divides the speed by this
  lookSensitivity: number; // ? Radians per pixel
};

/**
 * Blender's Walk mode (Shift+F): mouselook + WASD under pointer lock. Left click keeps the new
 * position, right click goes back. While active, the host calls `tick()` instead of orbiting.
 */
class WalkController extends PointerLockFeature {
  public static readonly CONFIG = {
    // ? Blender also steps the speed by 1.1 per press.
    defaults: { speed: 4, speedStep: 1.1, lookSensitivity: 0.0025 } satisfies WalkSettings,
    // ? Just short of straight up/down, where yaw and pitch stop being distinguishable.
    maxPitch: THREE.MathUtils.degToRad(90) - 0.01,
  } as const;

  private active = false;
  private isLockPending = false;
  private yaw = 0;
  private pitch = 0;

  // ? Saved on entry, to restore on cancel and to place the orbit target on confirm.
  private readonly preWalkPosition = new THREE.Vector3();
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

  private get camera(): THREE.Camera {
    return this.host.object;
  }

  constructor(
    private readonly host: WalkHost,
    private readonly keyBindings: KeyBindings,
    // ? Shared with `BlenderControls.settings` and read on every use, so changes apply live.
    private readonly settings: WalkSettings,
  ) {
    super();

    this.keyBindings.on("toggleWalk", this.onToggleWalk);
    this.keyBindings.on("walkSpeedUp", this.onWalkSpeedUp);
    this.keyBindings.on("walkSpeedDown", this.onWalkSpeedDown);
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

    // ? Kept from one walk to the next like Blender.
    this.settings.speed *= this.settings.speedStep;
  };

  private onWalkSpeedDown = (): void => {
    if (!this.active) return;

    this.settings.speed /= this.settings.speedStep;
  };

  private onPointerMove = ({ movementX, movementY }: PointerEvent): void => {
    const { maxPitch } = WalkController.CONFIG;
    const { lookSensitivity } = this.settings;

    this.yaw -= movementX * lookSensitivity;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - movementY * lookSensitivity,
      -maxPitch,
      maxPitch,
    );

    this.camera.quaternion.setFromEuler(
      new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"),
    );
  };

  /** Left click confirms, right click cancels, middle click does nothing (Blender's convention). */
  private onPointerDown = (event: PointerEvent): void => {
    const { button } = event;
    if (button === THREE.MOUSE.MIDDLE) return;

    event.preventDefault();
    this.keepWalkedPosition = button === THREE.MOUSE.LEFT;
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

    const { x, y } = new THREE.Euler().setFromQuaternion(
      this.camera.quaternion,
      "YXZ",
    );
    this.pitch = x;
    this.yaw = y;

    this.walkAbortController = new AbortController();
    const { signal } = this.walkAbortController;
    document.addEventListener("pointermove", this.onPointerMove, { signal });
    document.addEventListener("pointerdown", this.onPointerDown, { signal });

    this.host.onWalkStart();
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
      this.host.onWalkEnd(false);
      return;
    }

    // ? Moves the orbit target in front of the camera, or the next orbit would jump back to the old one.
    const forward: THREE.Vector3 = new THREE.Vector3(0, 0, -1).applyQuaternion(
      this.camera.quaternion,
    );
    this.host.target
      .copy(this.camera.position)
      .addScaledVector(forward, this.preWalkDistance);
    this.host.update();
    this.host.onWalkEnd(true);
  }

  /** Moves the camera with the held movement keys, call it every frame while `isActive`. */
  public tick(deltaSeconds: number): void {
    const { yaw, pitch, keyBindings } = this;
    const { speed } = this.settings;

    const isMovingForward: boolean = keyBindings.isHeld(
      "moveForward",
    );
    const isMovingBack: boolean = keyBindings.isHeld("moveBack");
    const isMovingRight: boolean = keyBindings.isHeld("moveRight");
    const isMovingLeft: boolean = keyBindings.isHeld("moveLeft");

    // ? Forward follows the pitch too (looking up and walking forward climbs), strafing stays level.
    const forward: THREE.Vector3 = new THREE.Vector3(0, 0, -1).applyEuler(
      new THREE.Euler(pitch, yaw, 0, "YXZ"),
    );
    const right: THREE.Vector3 = new THREE.Vector3(1, 0, 0).applyEuler(
      new THREE.Euler(0, yaw, 0, "YXZ"),
    );

    const moveDirection = new THREE.Vector3();
    if (isMovingForward) moveDirection.add(forward);
    if (isMovingBack) moveDirection.sub(forward);
    if (isMovingRight) moveDirection.add(right);
    if (isMovingLeft) moveDirection.sub(right);

    // ? No key held, or opposite keys cancelling out.
    if (moveDirection.lengthSq() === 0) return;

    moveDirection.normalize().multiplyScalar(speed * deltaSeconds);
    this.camera.position.add(moveDirection);
  }

  public override destroy(): void {
    super.destroy();
    this.walkAbortController?.abort();
    this.keyBindings.off("toggleWalk");
    this.keyBindings.off("walkSpeedUp");
    this.keyBindings.off("walkSpeedDown");
  }
}

export default WalkController;
