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
import Portal from "./Portal";

type WorldState = {
  helpersPosX: number;
  helpersPosY: number;
  helpersPosZ: number;
  gridVisible: boolean;
  gridColorSmall: string;
  gridColorBig: string;
  axesVisible: boolean;
  axesColorX: string;
  axesColorY: string;
  axesColorZ: string;
};

// * To install three-custom-shader-material (v6.4): git cherry-pick 02dfdbfafffb567a6504616b70f36483e05d5a14
class World implements Updatable, Destroyable {
  public static readonly CONFIG = {
    guiKey: "world-gui-state",
  } as const;

  private readonly experience: Experience | null;

  // ? Blender's grid and axes. Follows the controls by itself (fades, ortho side views).
  public viewport: BlenderViewport;
  public environment: Environment;
  public portal?: Portal;

  private guiRegistry: GUIStateRegistry<WorldState> | null = null;
  // ? Seeded from the lib's own defaults, so the GUI starts on what the viewport draws.
  private readonly DEBUG_DEFAULTS: WorldState = {
    helpersPosX: 0,
    helpersPosY: 0,
    helpersPosZ: 0,
    gridVisible: true,
    gridColorSmall: BlenderGrid.CONFIG.defaults.colorSmall,
    gridColorBig: BlenderGrid.CONFIG.defaults.colorBig,
    axesVisible: true,
    axesColorX: BlenderAxes.CONFIG.defaults.colorX,
    axesColorY: BlenderAxes.CONFIG.defaults.colorY,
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

    axesFolder.addColor(state, "axesColorX").name("X Color");
    registry.bind("axesColorX", (v) => {
      axes.setAxisColor("x", v);
    });

    axesFolder.addColor(state, "axesColorY").name("Y Color");
    registry.bind("axesColorY", (v) => {
      axes.setAxisColor("y", v);
    });

    axesFolder.addColor(state, "axesColorZ").name("Z Color");
    registry.bind("axesColorZ", (v) => {
      axes.setAxisColor("z", v);
    });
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
