import type GUI from "lil-gui";
import Experience, {
  Destroyable,
  Updatable,
} from "@modules/webgl/Experience/Experience";
import Environment from "./Environment";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import {
  BlenderAxes,
  BlenderGrid,
  BlenderViewport,
} from "three-blender-controls";
import type { AxisName } from "three-blender-controls";
import Portal from "./Portal";

type WorldState = {
  // ? Helpers origin, and how far above it the grid and axes sit
  helpersPosX: number;
  helpersPosY: number;
  helpersPosZ: number;
  gridLift: number;
  axesLift: number;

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

// * To install three-custom-shader-material (v6.4): git cherry-pick 02dfdbfafffb567a6504616b70f36483e05d5a14
class World implements Updatable, Destroyable {
  public static readonly CONFIG = {
    guiKey: "world-gui-state",
    // ? One GUI subfolder per axis, each with its own state keys.
    axisStateKeys: {
      x: { showKey: "axesShowX", colorKey: "axesColorX" },
      y: { showKey: "axesShowY", colorKey: "axesColorY" },
      z: { showKey: "axesShowZ", colorKey: "axesColorZ" },
    } satisfies Record<
      AxisName,
      { showKey: keyof WorldState; colorKey: keyof WorldState }
    >,
  } as const;

  private readonly experience: Experience | null;

  // ? Blender's grid and axes. Follows the controls by itself (fades, ortho side views).
  public viewport: BlenderViewport;
  public environment: Environment;
  public portal?: Portal;

  private guiRegistry: GUIStateRegistry<WorldState> | null = null;
  // ? Seeded from the lib's own defaults, so the GUI starts on what the viewport draws.
  private readonly DEBUG_DEFAULTS: WorldState = {
    // ? Helpers origin, and how far above it the grid and axes sit
    helpersPosX: 0,
    helpersPosY: 0,
    helpersPosZ: 0,
    gridLift: BlenderViewport.CONFIG.defaults.gridLift,
    axesLift: BlenderViewport.CONFIG.defaults.axesLift,

    // ? Grid
    gridVisible: true,
    gridColorSmall: BlenderGrid.CONFIG.defaults.colorSmall,
    gridColorBig: BlenderGrid.CONFIG.defaults.colorBig,

    // ? Axes, all 3
    axesVisible: true,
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

  private get resources() {
    return this.experience!.resources;
  }

  private get scene() {
    return this.experience!.scene;
  }

  constructor() {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.environment = new Environment();
    // ? No renderer and no fog: `Environment` owns the clear color and the fog.
    this.viewport = new BlenderViewport(
      { scene: this.scene, controls: this.camera.controls },
      { fog: false },
    );
    this.updateHelpersPositions();

    this.resources.on("textures-loaded", () => {
      this.portal = new Portal();
    });

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }

    console.log("World");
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
    const { guiKey } = World.CONFIG;
    const registry = new GUIStateRegistry<WorldState>(
      guiKey,
      this.DEBUG_DEFAULTS,
    );
    this.guiRegistry = registry;

    const worldFolder = this.debug.gui.addFolder("World");

    this.addHelpersFolder(worldFolder, registry);
    this.addGridFolder(worldFolder, registry);
    this.addAxesFolder(worldFolder, registry);
  }

  private addHelpersFolder(
    worldFolder: GUI,
    registry: GUIStateRegistry<WorldState>,
  ): void {
    const { state } = registry;
    const helpersFolder = worldFolder.addFolder("Helpers");

    helpersFolder
      .add(state, "helpersPosX")
      .min(-5)
      .max(5)
      .step(0.01)
      .name("Helpers X");
    registry.bind("helpersPosX", this.updateHelpersPositions);

    helpersFolder
      .add(state, "helpersPosY")
      .min(-5)
      .max(5)
      .step(0.01)
      .name("Helpers Y");
    registry.bind("helpersPosY", this.updateHelpersPositions);

    helpersFolder
      .add(state, "helpersPosZ")
      .min(-5)
      .max(5)
      .step(0.01)
      .name("Helpers Z");
    registry.bind("helpersPosZ", this.updateHelpersPositions);

    // ? Y gap above the helpers' position, against z-fighting with a floor sitting there.
    helpersFolder
      .add(state, "gridLift")
      .min(0)
      .max(0.1)
      .step(0.001)
      .name("Grid Y shift");
    registry.bind("gridLift", (v) => {
      this.viewport.gridLift = v;
    });

    helpersFolder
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
    worldFolder: GUI,
    registry: GUIStateRegistry<WorldState>,
  ): void {
    const { state } = registry;
    const { grid } = this.viewport;
    const gridFolder = worldFolder.addFolder("Grid");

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
    worldFolder: GUI,
    registry: GUIStateRegistry<WorldState>,
  ): void {
    const { state } = registry;
    const { axes } = this.viewport;
    const axesFolder = worldFolder.addFolder("Axes");

    axesFolder.add(state, "axesVisible").name("Visible");
    registry.bind("axesVisible", (v) => {
      axes.visible = v;
    });

    // ? Off draws the axes over every object, on lets objects hide them like Blender.
    axesFolder.add(state, "axesDepthTest").name("Hidden by objects");
    registry.bind("axesDepthTest", (v) => {
      axes.material.depthTest = v;
    });

    const { axisStateKeys } = World.CONFIG;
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

  // ? The viewport follows the controls by itself, nothing to do per frame yet.
  public update(): void {
    this.portal?.update();
  }

  public destroy(): void {
    this.environment.destroy();

    this.portal?.destroy();

    this.viewport.dispose();

    this.guiRegistry?.dispose();
  }
}

export default World;
