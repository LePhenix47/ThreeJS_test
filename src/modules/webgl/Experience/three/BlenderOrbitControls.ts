import { Camera, MOUSE } from "three";
import { OrbitControls } from "three/examples/jsm/Addons.js";

import { shortestAngleDelta } from "@/utils/numbers/math";

type AxisView = {
  readonly azimuth: number | null;
  readonly polar: number;
};

/**
 * `OrbitControls` with Blender's viewport navigation layered on top: middle-mouse to orbit,
 * numpad axis-snap views. Built entirely on `OrbitControls`' public API (`mouseButtons`,
 * `rotateLeft`, `rotateUp`, `getPolarAngle`, `getAzimuthalAngle`) — no private internals
 * touched, so it stays stable across three.js upgrades.
 *
 * Shift+middle-mouse pans without any extra wiring here — `OrbitControls`' own mousedown dispatch
 * already flips a `MOUSE.ROTATE`-mapped button to pan when a modifier key is held. Mutating
 * `mouseButtons.MIDDLE` ourselves on shift keydown/keyup would collide with that: the matching
 * `MOUSE.PAN` branch in the same dispatch flips modifier+pan back to rotate, so a self-managed
 * toggle and the library's own check fight over the same keypress.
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
  } as const;

  private readonly onAxisViewKey = (event: KeyboardEvent): void => {
    const key: string = event.ctrlKey ? `Ctrl+${event.code}` : event.code;

    const view: AxisView | undefined =
      BlenderOrbitControls.CONFIG.axisViews.get(key);
    if (!view) return;

    event.preventDefault();
    this.snapToAxisView(view);
  };

  constructor(
    object: Camera,
    domElement: HTMLElement | SVGElement | null = null,
  ) {
    super(object, domElement);

    // ? Blender: MMB orbits, Shift+MMB pans. LMB/RMB are tool/selection clicks in Blender, not
    // ? camera navigation, so they're freed up here instead of rotating/panning by default.
    this.mouseButtons.LEFT = null;
    this.mouseButtons.MIDDLE = MOUSE.ROTATE;
    this.mouseButtons.RIGHT = null;

    this.setBlenderKeyBindings();
  }

  private setBlenderKeyBindings(): void {
    window.addEventListener("keydown", this.onAxisViewKey);
  }

  /**
   * Rotates to a preset axis view, preserving the current zoom distance — matches Blender's
   * numpad views. Relies on `enableDamping` to ease into position over the next few frames, the
   * same mechanism a normal drag already uses, so no extra tweening is needed.
   */
  private snapToAxisView({ azimuth, polar }: AxisView): void {
    const currentPolar: number = super.getPolarAngle();
    super.rotateUp(-(polar - currentPolar));

    if (azimuth === null) return;

    const currentAzimuth: number = super.getAzimuthalAngle();
    super.rotateLeft(-shortestAngleDelta(currentAzimuth, azimuth));
  }

  public override dispose(): void {
    window.removeEventListener("keydown", this.onAxisViewKey);

    super.dispose();
  }
}

export default BlenderOrbitControls;
