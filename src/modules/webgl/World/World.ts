import Experience, {
  Destroyable,
  Updatable,
} from "@modules/webgl/Experience/Experience";
import Environment from "./Environment";
import DamagedHelmet from "./DamagedHelmet";
import * as THREE from "three";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import LoadingPlaneBackdrop from "./LoadingPlaneBackdrop";
import NameTag from "./NameTag";

type WorldState = {
  axisHelperVisible: boolean;
  gridHelperVisible: boolean;
  helpersPosX: number;
  helpersPosY: number;
  helpersPosZ: number;
};

// * To install three-custom-shader-material (v6.4): git cherry-pick 02dfdbfafffb567a6504616b70f36483e05d5a14
class World implements Updatable, Destroyable {
  public static readonly CONFIG = {
    guiKey: "world-gui-state",
    axisHelper: {
      size: 3,
      yShift: 0.02, // ? To avoid z fighting
    },
    gridHelper: {
      size: 10,
      subdivisions: 10,
      yShift: 0.01, // ? To avoid z fighting
    },
  } as const;

  private readonly experience: Experience | null;
  public environment?: Environment;
  public loadingPlaneBackdrop: LoadingPlaneBackdrop;
  public damagedHelmet?: DamagedHelmet;
  public nameTag: NameTag;

  private axisHelper: THREE.AxesHelper;
  private gridHelper: THREE.GridHelper;
  private guiRegistry: GUIStateRegistry<WorldState> | null = null;

  private readonly DEBUG_DEFAULTS: WorldState = {
    axisHelperVisible: false,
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
  private get resources() {
    return this.experience!.resources;
  }

  constructor() {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.loadingPlaneBackdrop = new LoadingPlaneBackdrop();
    // ? Pure geometry, no external assets — safe to construct directly, no resources gate needed
    this.nameTag = new NameTag();

    this.resources.on("textures-loaded", () => {
      this.environment = new Environment();

      this.damagedHelmet = new DamagedHelmet();
    });

    this.setHelpers();

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }

    console.log("World");
  }

  private setAxisHelper(): void {
    const { size } = World.CONFIG.axisHelper;
    const axisHelper = new THREE.AxesHelper(size);

    const { axisHelperVisible } = this.DEBUG_DEFAULTS;
    axisHelper.visible = axisHelperVisible;

    this.axisHelper = axisHelper;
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

    const { axisHelper, gridHelper } = World.CONFIG;

    const position = new THREE.Vector3(x, y, z);

    this.updateHelperPosition("axis", position, axisHelper.yShift);
    this.updateHelperPosition("grid", position, gridHelper.yShift);
  };

  private updateHelperPosition(
    helperType: "axis" | "grid",
    position: THREE.Vector3,
    offset: number = 0,
  ): void {
    const newPosition: THREE.Vector3 = structuredClone(position);
    newPosition.y += offset;

    switch (helperType) {
      case "axis": {
        this.axisHelper.position.copy(newPosition);
        break;
      }
      case "grid": {
        this.gridHelper.position.copy(newPosition);
        break;
      }

      default:
        break;
    }
  }

  private setHelpers(): void {
    this.setAxisHelper();
    this.setGridHelper();

    this.updateHelpersPositions();

    this.scene.add(this.axisHelper, this.gridHelper);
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

    helpersFolder.add(state, "axisHelperVisible").name("Axis Helper");
    registry.bind("axisHelperVisible", (v) => {
      this.axisHelper.visible = v;
    });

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
    this.scene.remove(this.axisHelper, this.gridHelper);
    this.axisHelper.dispose();
    this.gridHelper.dispose();
    this.guiRegistry?.dispose();
  }

  public update(): void {
    this.nameTag.update();
  }

  public destroy(): void {
    this.environment?.destroy();
    this.damagedHelmet?.destroy();
    this.loadingPlaneBackdrop.destroy();
    this.nameTag.destroy();
    this.removeHelpers();
  }
}

export default World;
