import type GUI from "lil-gui";

import {
  BlenderAxes,
  BlenderFog,
  BlenderGrid,
  readViewportColorVariable,
} from "@lib/blender-controls";
import type { BlenderViewport, FogFalloff } from "@lib/blender-controls";
import GUIStateRegistry from "@utils/classes/gui-state-registry";
import type { Destroyable } from "@utils/types/lifecycle.type";

type BackgroundState = {
  backgroundColor: string;
};

type GridState = {
  visible: boolean;
  colorSmall: string;
  colorBig: string;
};

type AxesState = {
  visible: boolean;
  colorX: string;
  colorY: string;
  colorZ: string;
};

type FogState = {
  color: string;
  start: number;
  depth: number;
  falloff: FogFalloff;
};

/** Debug GUI folders for the lib's Blender viewport: background, grid, axes and fog. */
class BlenderViewportGui implements Destroyable {
  public static readonly CONFIG = {
    guiKeys: {
      background: "blender-viewport-gui-state",
      grid: "blender-grid-gui-state",
      axes: "blender-axes-gui-state",
      fog: "blender-fog-gui-state",
    },
    fogFalloffs: ["quadratic", "linear", "inverseQuadratic"] satisfies FogFalloff[],
  } as const;

  private readonly registries: Array<{ dispose(): void }> = [];

  constructor(
    private readonly viewport: BlenderViewport,
    gui: GUI,
  ) {
    this.addBackgroundFolder(gui);
    this.addGridFolder(gui);
    this.addAxesFolder(gui);
    this.addFogFolder(gui);
  }

  private addBackgroundFolder(gui: GUI): void {
    const registry = new GUIStateRegistry<BackgroundState>(
      BlenderViewportGui.CONFIG.guiKeys.background,
      { backgroundColor: readViewportColorVariable() },
    );
    this.registries.push(registry);

    const folder: GUI = gui.addFolder("Viewport");
    folder.addColor(registry.state, "backgroundColor").name("Background");
    registry.bind("backgroundColor", (v) => this.viewport.setBackgroundColor(v));
  }

  private addGridFolder(gui: GUI): void {
    const { colorSmall, colorBig } = BlenderGrid.CONFIG.defaults;
    const registry = new GUIStateRegistry<GridState>(
      BlenderViewportGui.CONFIG.guiKeys.grid,
      { visible: true, colorSmall, colorBig },
    );
    this.registries.push(registry);

    const { grid } = this.viewport;
    const { state } = registry;
    const folder: GUI = gui.addFolder("Blender Grid");

    folder.add(state, "visible").name("Visible");
    registry.bind("visible", (v) => {
      grid.visible = v;
    });

    folder.addColor(state, "colorSmall").name("Small Color");
    registry.bind("colorSmall", (v) => grid.setSmallColor(v));

    folder.addColor(state, "colorBig").name("Big Color");
    registry.bind("colorBig", (v) => grid.setBigColor(v));
  }

  private addAxesFolder(gui: GUI): void {
    const { colorX, colorY, colorZ } = BlenderAxes.CONFIG.defaults;
    const registry = new GUIStateRegistry<AxesState>(
      BlenderViewportGui.CONFIG.guiKeys.axes,
      { visible: true, colorX, colorY, colorZ },
    );
    this.registries.push(registry);

    const { axes } = this.viewport;
    const { state } = registry;
    const folder: GUI = gui.addFolder("Blender Axes");

    folder.add(state, "visible").name("Visible");
    registry.bind("visible", (v) => {
      axes.visible = v;
    });

    folder.addColor(state, "colorX").name("X Color");
    registry.bind("colorX", (v) => axes.setAxisColor("x", v));

    folder.addColor(state, "colorY").name("Y Color");
    registry.bind("colorY", (v) => axes.setAxisColor("y", v));

    folder.addColor(state, "colorZ").name("Z Color");
    registry.bind("colorZ", (v) => axes.setAxisColor("z", v));
  }

  private addFogFolder(gui: GUI): void {
    const { color, start, depth, falloff } = BlenderFog.CONFIG.defaults;
    const registry = new GUIStateRegistry<FogState>(
      BlenderViewportGui.CONFIG.guiKeys.fog,
      { color, start, depth, falloff },
    );
    this.registries.push(registry);

    const { fog } = this.viewport;
    const { state } = registry;
    const folder: GUI = gui.addFolder("Fog");

    folder.addColor(state, "color").name("Color");
    registry.bind("color", (v) => {
      fog.color.set(v);
    });

    folder.add(state, "start").min(0).max(50).step(0.1).name("Start");
    registry.bind("start", (v) => fog.setStart(v));

    folder.add(state, "depth").min(0.1).max(100).step(0.1).name("Depth");
    registry.bind("depth", (v) => fog.setDepth(v));

    folder
      .add(state, "falloff", BlenderViewportGui.CONFIG.fogFalloffs)
      .name("Falloff");
    registry.bind("falloff", (v) => fog.setFalloff(v));
  }

  public destroy(): void {
    for (const registry of this.registries) {
      registry.dispose();
    }
  }
}

export default BlenderViewportGui;
