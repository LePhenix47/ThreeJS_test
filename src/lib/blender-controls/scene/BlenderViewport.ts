import type { ColorRepresentation, Scene, Vector3Like } from "three";

import type BlenderControls from "../BlenderControls";
import type { SideViewAxis } from "../types";
import { readViewportColorVariable, setViewportColorVariable } from "../utils";
import BlenderAxes from "./BlenderAxes";
import type { BlenderAxesOptions } from "./BlenderAxes";
import BlenderFog from "./BlenderFog";
import type { BlenderFogOptions } from "./BlenderFog";
import BlenderGrid from "./BlenderGrid";
import type { BlenderGridOptions } from "./BlenderGrid";

type ViewportTargets = {
  scene: Scene;
  controls: BlenderControls;
  /** Gets Blender's background as clear color. Leave it out to keep your own. */
  renderer?: { setClearColor(color: ColorRepresentation): void };
};

export type BlenderViewportOptions = Partial<{
  /** Defaults to the `--bc-viewport-color` CSS variable, so it matches the gizmo. */
  backgroundColor: string;
  /** Raises the grid above `setPosition`'s height, so it doesn't z-fight a floor there. */
  gridLift: number;
  /** Raises the axes above `setPosition`'s height, so they don't z-fight the grid. */
  axesLift: number;
  grid: BlenderGridOptions;
  axes: BlenderAxesOptions;
  fog: BlenderFogOptions;
}>;

/**
 * Makes a scene look like Blender's viewport: background, grid, colored axes and mist. Also keeps
 * the grid and axes in sync with the controls (ortho side views). Call `update()` every frame.
 */
class BlenderViewport {
  public static readonly CONFIG = {
    defaults: { gridLift: 0.01, axesLift: 0.02 },
  } as const;

  public gridLift: number;
  public axesLift: number;

  public readonly grid: BlenderGrid;
  public readonly axes: BlenderAxes;
  public readonly fog: BlenderFog;

  private readonly scene: Scene;
  private readonly controls: BlenderControls;
  private readonly renderer: ViewportTargets["renderer"] | null;

  constructor(
    { scene, controls, renderer }: ViewportTargets,
    options: BlenderViewportOptions = {},
  ) {
    const { defaults } = BlenderViewport.CONFIG;
    const {
      backgroundColor = readViewportColorVariable(),
      gridLift = defaults.gridLift,
      axesLift = defaults.axesLift,
      grid,
      axes,
      fog,
    } = options;

    this.gridLift = gridLift;
    this.axesLift = axesLift;

    this.scene = scene;
    this.controls = controls;
    this.renderer = renderer ?? null;

    this.grid = new BlenderGrid(grid);
    this.axes = new BlenderAxes(axes);
    // ? Blender's mist takes the world color, so the fog matches the background unless told otherwise.
    this.fog = new BlenderFog({ ...fog, color: fog?.color ?? backgroundColor });

    this.scene.add(this.grid, this.axes);
    this.scene.fog = this.fog;
    this.setBackgroundColor(backgroundColor);
    this.setPosition({ x: 0, y: 0, z: 0 });

    this.controls.addEventListener("sideviewchange", this.onSideViewChange);
  }

  /**
   * Sets the renderer's clear color (if a renderer was given) and the `--bc-viewport-color` CSS
   * variable, so the gizmo fades toward the same color. The fog keeps its own color.
   */
  public setBackgroundColor(color: string): void {
    this.renderer?.setClearColor(color);
    setViewportColorVariable(color);
  }

  /** Moves the grid and axes origin, e.g. onto a floor. */
  public setPosition({ x, y, z }: Vector3Like): void {
    const { gridLift, axesLift } = this;

    this.grid.position.set(x, y + gridLift, z);
    this.axes.position.set(x, y + axesLift, z);
  }

  /** Feeds the axes' fade the current camera, call it every frame after the controls' update. */
  public update(): void {
    this.axes.update(this.controls.object, this.controls.getDistance());
  }

  public dispose(): void {
    this.controls.removeEventListener("sideviewchange", this.onSideViewChange);

    this.scene.remove(this.grid, this.axes);
    if (this.scene.fog === this.fog) this.scene.fog = null;

    this.grid.dispose();
    this.axes.dispose();
  }

  /** Ortho side views stand the grid up and keep one axis line, like Blender. */
  private onSideViewChange = ({ axis }: { axis: SideViewAxis | null }): void => {
    this.grid.setSideViewAxis(axis);
    this.axes.setSideViewAxis(axis);
  };
}

export default BlenderViewport;
