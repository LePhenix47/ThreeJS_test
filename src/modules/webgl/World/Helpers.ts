import type GUI from "lil-gui";
import Experience, { Destroyable } from "@modules/webgl/Experience/Experience";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import {
  BlenderAxes,
  BlenderGrid,
  BlenderViewport,
} from "three-blender-controls";
import type { AxisName, GridSideViewLayering } from "three-blender-controls";

type HelpersState = {
  // ? Helpers origin, and how far above it the grid and axes sit
  helpersPosX: number;
  helpersPosY: number;
  helpersPosZ: number;
  gridLift: number;
  axesLift: number;

  // ? Grid and axes, in ortho axis views
  sideViewLayering: GridSideViewLayering;

  // ? Grid
  gridVisible: boolean;
  gridColorSmall: string;
  gridColorBig: string;

  // ? Axes, all 3
  axesVisible: boolean;
  axesDepthTest: boolean;

  // ? Axes, each one
  axesShowX: boolean;
  axesColorX: string;

  axesShowY: boolean;
  axesColorY: string;

  axesShowZ: boolean;
  axesColorZ: string;
};

class Helpers implements Destroyable {
  public static readonly CONFIG = {
    guiKey: "helpers-gui-state",
    sideViewLayerings: [
      "behind",
      "onTop",
      "depthTested",
    ] satisfies GridSideViewLayering[],
    // ? One GUI subfolder per axis, each with its own state keys.
    axisStateKeys: {
      x: { showKey: "axesShowX", colorKey: "axesColorX" },
      y: { showKey: "axesShowY", colorKey: "axesColorY" },
      z: { showKey: "axesShowZ", colorKey: "axesColorZ" },
    } satisfies Record<
      AxisName,
      { showKey: keyof HelpersState; colorKey: keyof HelpersState }
    >,
  } as const;

  private readonly experience: Experience | null;

  // ? Blender's grid and axes. Follows the controls by itself (fades, ortho side views).
  public viewport: BlenderViewport;

  private guiRegistry: GUIStateRegistry<HelpersState> | null = null;
  // ? Seeded from the lib's own defaults, so the GUI starts on what the viewport draws.
  private readonly DEBUG_DEFAULTS: HelpersState = {
    // ? Helpers origin, and how far above it the grid and axes sit
    helpersPosX: 0,
    helpersPosY: 0,
    helpersPosZ: 0,
    gridLift: BlenderViewport.CONFIG.defaults.gridLift,
    axesLift: BlenderViewport.CONFIG.defaults.axesLift,

    // ? Grid and axes, in ortho axis views
    sideViewLayering: BlenderGrid.CONFIG.defaults.sideViewLayering,

    // ? Grid
    gridVisible: false,
    gridColorSmall: BlenderGrid.CONFIG.defaults.colorSmall,
    gridColorBig: BlenderGrid.CONFIG.defaults.colorBig,

    // ? Axes, all 3
    axesVisible: false,
    axesDepthTest: BlenderAxes.CONFIG.defaults.depthTest,

    // ? Axes, each one
    axesShowX: BlenderAxes.CONFIG.defaults.visibleAxes.x,
    axesColorX: BlenderAxes.CONFIG.defaults.colorX,

    axesShowY: BlenderAxes.CONFIG.defaults.visibleAxes.y,
    axesColorY: BlenderAxes.CONFIG.defaults.colorY,

    axesShowZ: BlenderAxes.CONFIG.defaults.visibleAxes.z,
    axesColorZ: BlenderAxes.CONFIG.defaults.colorZ,
  };

  private get debug() {
    return this.experience!.debug;
  }

  private get camera() {
    return this.experience!.camera;
  }

  private get scene() {
    return this.experience!.scene;
  }

  constructor() {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.setViewport();
    this.updateHelpersPositions();

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }
  }

  private setViewport(): void {
    // ? No renderer and no fog: `Environment` owns the clear color and the fog.
    this.viewport = new BlenderViewport(
      { scene: this.scene, controls: this.camera.controls },
      { fog: false },
    );
  }

  private updateHelpersPositions = (): void => {
    const {
      helpersPosX: x,
      helpersPosY: y,
      helpersPosZ: z,
    } = this.guiRegistry?.state || this.DEBUG_DEFAULTS;

    // ? The viewport lifts the grid and axes a hair above this point itself, against z-fighting.
    this.viewport.setPosition({ x, y, z });
  };

  private addDebugFolders(): void {
    const { guiKey } = Helpers.CONFIG;
    const registry = new GUIStateRegistry<HelpersState>(
      guiKey,
      this.DEBUG_DEFAULTS,
    );
    this.guiRegistry = registry;

    const helpersFolder = this.debug.gui.addFolder("Helpers");

    // ? Ortho axis views only, grid and axes: behind objects like Blender, over them, or depth tested like a real plane.
    const { sideViewLayerings } = Helpers.CONFIG;
    helpersFolder
      .add(registry.state, "sideViewLayering", sideViewLayerings)
      .name("Side view layering");
    registry.bind("sideViewLayering", (v) => {
      this.viewport.setSideViewLayering(v);
    });

    this.addPositionFolder(helpersFolder, registry);
    this.addGridFolder(helpersFolder, registry);
    this.addAxesFolder(helpersFolder, registry);
  }

  private addPositionFolder(
    helpersFolder: GUI,
    registry: GUIStateRegistry<HelpersState>,
  ): void {
    const { state } = registry;
    const positionFolder = helpersFolder.addFolder("Position");

    positionFolder
      .add(state, "helpersPosX")
      .min(-5)
      .max(5)
      .step(0.01)
      .name("X");
    registry.bind("helpersPosX", this.updateHelpersPositions);

    positionFolder
      .add(state, "helpersPosY")
      .min(-5)
      .max(5)
      .step(0.01)
      .name("Y");
    registry.bind("helpersPosY", this.updateHelpersPositions);

    positionFolder
      .add(state, "helpersPosZ")
      .min(-5)
      .max(5)
      .step(0.01)
      .name("Z");
    registry.bind("helpersPosZ", this.updateHelpersPositions);

    // ? Y gap above the helpers' position, against z-fighting with a floor sitting there.
    positionFolder
      .add(state, "gridLift")
      .min(0)
      .max(0.1)
      .step(0.001)
      .name("Grid Y shift");
    registry.bind("gridLift", (v) => {
      this.viewport.gridLift = v;
    });

    positionFolder
      .add(state, "axesLift")
      .min(0)
      .max(0.1)
      .step(0.001)
      .name("Axes Y shift");
    registry.bind("axesLift", (v) => {
      this.viewport.axesLift = v;
    });
  }

  private addGridFolder(
    helpersFolder: GUI,
    registry: GUIStateRegistry<HelpersState>,
  ): void {
    const { state } = registry;
    const { grid } = this.viewport;
    const gridFolder = helpersFolder.addFolder("Grid");

    gridFolder.add(state, "gridVisible").name("Visible");
    registry.bind("gridVisible", (v) => {
      grid.visible = v;
    });

    gridFolder.addColor(state, "gridColorSmall").name("Small Color");
    registry.bind("gridColorSmall", (v) => {
      grid.setSmallColor(v);
    });

    gridFolder.addColor(state, "gridColorBig").name("Big Color");
    registry.bind("gridColorBig", (v) => {
      grid.setBigColor(v);
    });
  }

  private addAxesFolder(
    helpersFolder: GUI,
    registry: GUIStateRegistry<HelpersState>,
  ): void {
    const { state } = registry;
    const { axes } = this.viewport;
    const axesFolder = helpersFolder.addFolder("Axes");

    axesFolder.add(state, "axesVisible").name("Visible");
    registry.bind("axesVisible", (v) => {
      axes.visible = v;
    });

    // ? Off draws the axes over every object, on lets objects hide them like Blender. Ortho axis views use the grid's layering.
    axesFolder.add(state, "axesDepthTest").name("Hidden by objects");
    registry.bind("axesDepthTest", (v) => {
      axes.setDepthTest(v);
    });

    const { axisStateKeys } = Helpers.CONFIG;
    const axisEntries = Object.entries(axisStateKeys) as [
      AxisName,
      (typeof axisStateKeys)[AxisName],
    ][];

    for (const [axis, { showKey, colorKey }] of axisEntries) {
      const axisFolder = axesFolder.addFolder(axis.toUpperCase());

      axisFolder.add(state, showKey).name("Visible");
      registry.bind(showKey, (v) => {
        axes.setAxisVisible(axis, v);
      });

      axisFolder.addColor(state, colorKey).name("Color");
      registry.bind(colorKey, (v) => {
        axes.setAxisColor(axis, v);
      });
    }
  }

  public destroy(): void {
    this.viewport.dispose();

    this.guiRegistry?.dispose();
  }
}

export default Helpers;
