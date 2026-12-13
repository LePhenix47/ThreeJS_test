import Experience, {
  Destroyable,
  Updatable,
} from "@modules/webgl/Experience/Experience";
import Environment from "./Environment";
import Floor from "./Floor";
import BlenderFog from "./BlenderFog";
import BlenderAxes from "./BlenderAxes";
import * as THREE from "three";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";

type WorldState = {
  gridHelperVisible: boolean;
  helpersPosX: number;
  helpersPosY: number;
  helpersPosZ: number;
};

// * To install three-custom-shader-material (v6.4): git cherry-pick 02dfdbfafffb567a6504616b70f36483e05d5a14
class World implements Updatable, Destroyable {
  public static readonly CONFIG = {
    guiKey: "world-gui-state",
    gridHelper: {
      size: 1_000,
      subdivisions: 1_000,
      yShift: 0.01, // ? To avoid z fighting
    },
  } as const;

  private readonly experience: Experience | null;
  public environment?: Environment;
  public floor?: Floor;
  public fog?: BlenderFog;
  public blenderAxes?: BlenderAxes;
  private gridHelper: THREE.GridHelper;
  private guiRegistry: GUIStateRegistry<WorldState> | null = null;

  private readonly DEBUG_DEFAULTS: WorldState = {
    gridHelperVisible: false,
    helpersPosX: 0,
    helpersPosY: 0,
    helpersPosZ: 0,
  };

  private get scene() {
    return this.experience!.scene;
  }

  private get debug() {
    return this.experience!.debug;
  }

  private get camera() {
    return this.experience!.camera;
  }

  constructor() {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    const fog = new BlenderFog();
    this.fog = fog;
    this.floor = new Floor(fog);
    this.environment = new Environment();
    this.blenderAxes = new BlenderAxes();
    this.setHelpers();

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }

    console.log("World");
  }

  private setGridHelper() {
    const { size, subdivisions } = World.CONFIG.gridHelper;
    const gridHelper = new THREE.GridHelper(size, subdivisions);

    const { gridHelperVisible } = this.DEBUG_DEFAULTS;
    gridHelper.visible = gridHelperVisible;

    this.gridHelper = gridHelper;
  }

  private updateHelpersPositions = (): void => {
    const {
      helpersPosX: x,
      helpersPosY: y,
      helpersPosZ: z,
    } = this.guiRegistry?.state || this.DEBUG_DEFAULTS;

    const { yShift } = World.CONFIG.gridHelper;

    const position = new THREE.Vector3(x, y + yShift, z);

    this.gridHelper.position.copy(position);
  };

  private setHelpers(): void {
    this.setGridHelper();

    this.updateHelpersPositions();

    this.scene.add(this.gridHelper);
  }

  private addDebugFolders(): void {
    const { guiKey } = World.CONFIG;
    const registry = new GUIStateRegistry<WorldState>(
      guiKey,
      this.DEBUG_DEFAULTS,
    );
    this.guiRegistry = registry;

    const { state } = registry;
    const { gui } = this.debug;

    const worldFolder = gui.addFolder("World");

    const helpersFolder = worldFolder.addFolder("Helpers");

    helpersFolder.add(state, "gridHelperVisible").name("Grid Helper");
    registry.bind("gridHelperVisible", (v) => {
      this.gridHelper.visible = v;
    });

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

    worldFolder
      .add(
        {
          resetPivot: () => {
            const { controls } = this.camera;
            controls.target.set(0, 0, 0);
            controls.update();
          },
        },
        "resetPivot",
      )
      .name("Reset Camera Pivot");
  }

  private removeHelpers(): void {
    this.scene.remove(this.gridHelper);
    this.gridHelper.dispose();
    this.guiRegistry?.dispose();
  }

  public update(): void {
    this.blenderAxes?.update();
  }

  public destroy(): void {
    this.floor?.destroy();
    this.environment?.destroy();
    this.fog?.destroy();
    this.blenderAxes?.destroy();
    this.removeHelpers();
  }
}

export default World;
