import gsap from "gsap";
import { MathUtils } from "three";

import type { Destroyable } from "@/utils/types/lifecycle.type";
import { shortestAngleDelta } from "@/utils/numbers/math";
import KeyBindings, { InputAction } from "@utils/classes/key-bindings";

type AxisView = {
  readonly azimuth: number;
  readonly polar: number;
};

type AxisSnapHost = {
  enabled: boolean;
  rotateLeft(angle: number): void;
  rotateUp(angle: number): void;
  getPolarAngle(): number;
  getAzimuthalAngle(): number;
  onAxisSnap(): void;
};

/** Numpad 1/3/7 (+Shift) axis-snap, Blender's own view shortcuts. */
class AxisViewSnapper implements Destroyable {
  public static readonly CONFIG = {
    // ? At the poles (top/bottom) azimuth sets the view's roll. 0 keeps X pointing right, like
    // ? Blender's top/bottom views.
    views: new Map<InputAction, AxisView>(
      Object.entries({
        [InputAction.ViewFront]: {
          azimuth: MathUtils.degToRad(0),
          polar: MathUtils.degToRad(90),
        },
        [InputAction.ViewBack]: {
          azimuth: MathUtils.degToRad(180),
          polar: MathUtils.degToRad(90),
        },
        [InputAction.ViewRight]: {
          azimuth: MathUtils.degToRad(90),
          polar: MathUtils.degToRad(90),
        },
        [InputAction.ViewLeft]: {
          azimuth: MathUtils.degToRad(-90),
          polar: MathUtils.degToRad(90),
        },
        [InputAction.ViewTop]: {
          azimuth: MathUtils.degToRad(0),
          polar: MathUtils.degToRad(0),
        },
        [InputAction.ViewBottom]: {
          azimuth: MathUtils.degToRad(0),
          polar: MathUtils.degToRad(180),
        },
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

    const { views } = AxisViewSnapper.CONFIG;
    for (const [action, view] of views) {
      this.keyBindings.on(action, () => this.onViewAction(view));
    }
  }

  private readonly onViewAction = (view: AxisView): void => {
    if (!this.host.enabled) return;

    this.snapToView(view);
  };

  /** Same snap as the numpad shortcut for `action`, for callers that aren't the keyboard. */
  public snapTo(action: InputAction): void {
    const view = AxisViewSnapper.CONFIG.views.get(action);
    if (!view) return;

    this.onViewAction(view);
  }

  /** Tweens to a preset axis view, preserving the current zoom distance. */
  private snapToView({ azimuth, polar }: AxisView): void {
    this.activeTween?.kill();
    this.host.onAxisSnap();

    const current = {
      polar: this.host.getPolarAngle(),
      azimuth: this.host.getAzimuthalAngle(),
    };
    const target = {
      polar,
      azimuth: current.azimuth + shortestAngleDelta(current.azimuth, azimuth),
    };
    const progress = { ...current };

    this.activeTween = gsap.to(progress, {
      ...target,
      duration: AxisViewSnapper.CONFIG.snapDuration,
      ease: "power2.out",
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

    const { views } = AxisViewSnapper.CONFIG;
    for (const [action] of views) {
      this.keyBindings.off(action);
    }
  }
}

export default AxisViewSnapper;
