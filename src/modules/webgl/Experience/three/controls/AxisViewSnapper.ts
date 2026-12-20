import gsap from "gsap";
import { MathUtils } from "three";

import type { Destroyable } from "@/utils/types/lifecycle.type";
import { shortestAngleDelta } from "@/utils/numbers/math";
import KeyBindings, { InputAction } from "@utils/classes/key-bindings";

type AxisView = {
  readonly azimuthDeg: number;
  readonly polarDeg: number;
};

type AxisSnapHost = {
  enabled: boolean;
  rotateLeft(angle: number): void;
  rotateUp(angle: number): void;
  getPolarAngle(): number;
  getAzimuthalAngle(): number;
  onAxisSnap(): void;
};

/** Blender's numpad views (1/3/7, Shift for the opposite side): tweens the camera onto an axis. */
class AxisViewSnapper implements Destroyable {
  public static readonly CONFIG = {
    // ? At the poles (top/bottom) azimuth sets the view's roll, 0 keeps X pointing right like Blender.
    views: new Map<InputAction, AxisView>(
      Object.entries({
        [InputAction.ViewFront]: { azimuthDeg: 0, polarDeg: 90 },
        [InputAction.ViewBack]: { azimuthDeg: 180, polarDeg: 90 },
        [InputAction.ViewRight]: { azimuthDeg: 90, polarDeg: 90 },
        [InputAction.ViewLeft]: { azimuthDeg: -90, polarDeg: 90 },
        [InputAction.ViewTop]: { azimuthDeg: 0, polarDeg: 0 },
        [InputAction.ViewBottom]: { azimuthDeg: 0, polarDeg: 180 },
      }) as Array<[InputAction, AxisView]>,
    ),
    snapDuration: 0.35,
  } as const;

  private readonly keyBindings: KeyBindings;
  private activeTween: gsap.core.Tween | null = null;

  constructor(private readonly host: AxisSnapHost) {
    const keyBindings = KeyBindings.instance;
    if (!keyBindings) throw new Error("KeyBindings instance not found");
    this.keyBindings = keyBindings;

    for (const action of AxisViewSnapper.CONFIG.views.keys()) {
      this.keyBindings.on(action, () => this.snapTo(action));
    }
  }

  /** Tweens to the axis view bound to `action`, keeping the current zoom distance. */
  public snapTo(action: InputAction): void {
    const { views, snapDuration } = AxisViewSnapper.CONFIG;
    const view: AxisView | undefined = views.get(action);
    if (!view || !this.host.enabled) return;

    this.activeTween?.kill();
    this.host.onAxisSnap();

    const { azimuthDeg, polarDeg } = view;
    const current = {
      polar: this.host.getPolarAngle(),
      azimuth: this.host.getAzimuthalAngle(),
    };
    const targetAzimuth: number = MathUtils.degToRad(azimuthDeg);
    const target = {
      polar: MathUtils.degToRad(polarDeg),
      // ? Goes the short way around, 350° to 10° turns 20° instead of 340°.
      azimuth:
        current.azimuth + shortestAngleDelta(current.azimuth, targetAzimuth),
    };
    const progress = { ...current };

    this.activeTween = gsap.to(progress, {
      ...target,
      duration: snapDuration,
      ease: "power2.out",
      // ? OrbitControls only rotates by relative amounts, so each frame applies the step since the last one.
      onUpdate: () => {
        this.host.rotateUp(current.polar - progress.polar);
        this.host.rotateLeft(current.azimuth - progress.azimuth);
        current.polar = progress.polar;
        current.azimuth = progress.azimuth;
      },
    });
  }

  public destroy(): void {
    this.activeTween?.kill();

    for (const action of AxisViewSnapper.CONFIG.views.keys()) {
      this.keyBindings.off(action);
    }
  }
}

export default AxisViewSnapper;
