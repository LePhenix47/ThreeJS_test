import { MathUtils } from "three";

import type { Destroyable } from "@/utils/types/lifecycle.type";
import { shortestAngleDelta } from "@/utils/numbers/math";
import KeyBindings, { InputAction } from "@utils/classes/key-bindings";

type AxisView = {
  readonly azimuth: number | null;
  readonly polar: number;
};

type AxisSnapHost = {
  enabled: boolean;
  rotateLeft(angle: number): void;
  rotateUp(angle: number): void;
  getPolarAngle(): number;
  getAzimuthalAngle(): number;
};

/** Numpad 1/3/7 (+Shift) axis-snap, Blender's own view shortcuts. */
class AxisViewSnapper implements Destroyable {
  public static readonly CONFIG = {
    // ? `azimuth: null` means "leave horizontal orbit untouched" — at the poles (top/bottom) it
    // ? has no visual meaning, so snapping it would just spin the view for no reason.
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
        [InputAction.ViewTop]: { azimuth: null, polar: MathUtils.degToRad(0) },
        [InputAction.ViewBottom]: {
          azimuth: null,
          polar: MathUtils.degToRad(180),
        },
      }) as Array<[InputAction, AxisView]>,
    ),
  } as const;

  private readonly keyBindings: KeyBindings;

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

  /** Rotates to a preset axis view, preserving the current zoom distance. */
  private snapToView({ azimuth, polar }: AxisView): void {
    const currentPolar: number = this.host.getPolarAngle();
    this.host.rotateUp(currentPolar - polar);

    if (azimuth === null) return;

    const currentAzimuth: number = this.host.getAzimuthalAngle();
    this.host.rotateLeft(-shortestAngleDelta(currentAzimuth, azimuth));
  }

  public destroy(): void {
    const { views } = AxisViewSnapper.CONFIG;
    for (const [action] of views) {
      this.keyBindings.off(action);
    }
  }
}

export default AxisViewSnapper;
