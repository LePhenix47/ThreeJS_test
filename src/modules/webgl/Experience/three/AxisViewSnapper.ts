import { MathUtils } from "three";

import type { Destroyable } from "@/utils/types/lifecycle.type";
import { shortestAngleDelta } from "@/utils/numbers/math";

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

/** Numpad 1/3/7 (+Ctrl) axis-snap, Blender's own view shortcuts. */
class AxisViewSnapper implements Destroyable {
  public static readonly CONFIG = {
    // ? Keyed by `event.code`, or `Ctrl+${event.code}` for the opposite-side view. `azimuth:
    // ? null` means "leave horizontal orbit untouched" — at the poles (top/bottom) it has no
    // ? visual meaning, so snapping it would just spin the view for no reason.
    axisViews: new Map<string, AxisView>(
      Object.entries({
        Numpad1: {
          azimuth: MathUtils.degToRad(0),
          polar: MathUtils.degToRad(90),
        }, // Front
        "Ctrl+Numpad1": {
          azimuth: MathUtils.degToRad(180),
          polar: MathUtils.degToRad(90),
        }, // Back
        Numpad3: {
          azimuth: MathUtils.degToRad(90),
          polar: MathUtils.degToRad(90),
        }, // Right
        "Ctrl+Numpad3": {
          azimuth: MathUtils.degToRad(-90),
          polar: MathUtils.degToRad(90),
        }, // Left
        Numpad7: { azimuth: null, polar: MathUtils.degToRad(0) }, // Top
        "Ctrl+Numpad7": { azimuth: null, polar: MathUtils.degToRad(180) }, // Bottom
      }),
    ),
  } as const;

  private readonly abortController = new AbortController();

  private readonly onAxisViewKey = (event: KeyboardEvent): void => {
    if (!this.host.enabled) return;

    const key: string = event.ctrlKey ? `Ctrl+${event.code}` : event.code;
    const view: AxisView | undefined =
      AxisViewSnapper.CONFIG.axisViews.get(key);
    if (!view) return;

    event.preventDefault();
    this.snapToView(view);
  };

  constructor(private readonly host: AxisSnapHost) {
    window.addEventListener("keydown", this.onAxisViewKey, {
      signal: this.abortController.signal,
    });
  }

  /** Rotates to a preset axis view, preserving the current zoom distance. */
  private snapToView({ azimuth, polar }: AxisView): void {
    const currentPolar: number = this.host.getPolarAngle();
    this.host.rotateUp(-(polar - currentPolar));

    if (azimuth === null) return;

    const currentAzimuth: number = this.host.getAzimuthalAngle();
    this.host.rotateLeft(-shortestAngleDelta(currentAzimuth, azimuth));
  }

  public destroy(): void {
    this.abortController.abort();
  }
}

export default AxisViewSnapper;
