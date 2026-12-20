import * as THREE from "three";

import type KeyBindings from "../KeyBindings";
import type { BlenderAction } from "../KeyBindings";
import type { AxisViewName } from "../types";
import { easeOutCubic, shortestAngleDelta } from "../utils";

type AxisView = {
  readonly action: BlenderAction;
  readonly azimuthDeg: number;
  readonly polarDeg: number;
};

type SphericalAngles = {
  polar: number;
  azimuth: number;
};

type SnapTween = {
  readonly from: SphericalAngles;
  readonly to: SphericalAngles;
  // ? How far the tween has already rotated the camera, see `tick()`.
  readonly applied: SphericalAngles;
  readonly startTime: number;
};

export type SnapSettings = {
  duration: number; // ? Seconds, 0 snaps instantly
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
class AxisViewSnapper {
  public static readonly CONFIG = {
    // ? At the poles (top/bottom) azimuth sets the view's roll, 0 keeps X pointing right like Blender.
    views: new Map<AxisViewName, AxisView>(
      Object.entries({
        front: { action: "viewFront", azimuthDeg: 0, polarDeg: 90 },
        back: { action: "viewBack", azimuthDeg: 180, polarDeg: 90 },
        right: { action: "viewRight", azimuthDeg: 90, polarDeg: 90 },
        left: { action: "viewLeft", azimuthDeg: -90, polarDeg: 90 },
        top: { action: "viewTop", azimuthDeg: 0, polarDeg: 0 },
        bottom: { action: "viewBottom", azimuthDeg: 0, polarDeg: 180 },
      }) as Array<[AxisViewName, AxisView]>,
    ),
    defaults: { duration: 0.35 } satisfies SnapSettings,
  } as const;

  private tween: SnapTween | null = null;

  constructor(
    private readonly host: AxisSnapHost,
    private readonly keyBindings: KeyBindings,
    // ? Shared with `BlenderControls.settings` and read on every use, so changes apply live.
    private readonly settings: SnapSettings,
  ) {
    for (const [viewName, { action }] of AxisViewSnapper.CONFIG.views) {
      this.keyBindings.on(action, () => this.snapTo(viewName));
    }
  }

  /** Starts tweening to `viewName`, keeping the current zoom distance. */
  public snapTo(viewName: AxisViewName): void {
    const view: AxisView | undefined = AxisViewSnapper.CONFIG.views.get(viewName);
    if (!view || !this.host.enabled) return;

    this.host.onAxisSnap();

    const { azimuthDeg, polarDeg } = view;
    const from: SphericalAngles = {
      polar: this.host.getPolarAngle(),
      azimuth: this.host.getAzimuthalAngle(),
    };
    const targetAzimuth: number = THREE.MathUtils.degToRad(azimuthDeg);
    const to: SphericalAngles = {
      polar: THREE.MathUtils.degToRad(polarDeg),
      // ? Goes the short way around, 350° to 10° turns 20° instead of 340°.
      azimuth: from.azimuth + shortestAngleDelta(from.azimuth, targetAzimuth),
    };

    this.tween = { from, to, applied: { ...from }, startTime: performance.now() };
  }

  /** Rotates the camera by this frame's share of the snap. Call it before OrbitControls' own update. */
  public tick(): void {
    const { tween } = this;
    if (!tween) return;

    const { from, to, applied, startTime } = tween;
    const { duration } = this.settings;
    const elapsedSeconds: number = (performance.now() - startTime) / 1000;
    const progress: number =
      duration > 0 ? Math.min(elapsedSeconds / duration, 1) : 1;
    const eased: number = easeOutCubic(progress);

    const polar: number = THREE.MathUtils.lerp(from.polar, to.polar, eased);
    const azimuth: number = THREE.MathUtils.lerp(from.azimuth, to.azimuth, eased);

    // ? OrbitControls only rotates by relative amounts, so each frame applies the step since the last one.
    this.host.rotateUp(applied.polar - polar);
    this.host.rotateLeft(applied.azimuth - azimuth);
    applied.polar = polar;
    applied.azimuth = azimuth;

    if (progress === 1) this.tween = null;
  }

  public destroy(): void {
    this.tween = null;

    for (const { action } of AxisViewSnapper.CONFIG.views.values()) {
      this.keyBindings.off(action);
    }
  }
}

export default AxisViewSnapper;
