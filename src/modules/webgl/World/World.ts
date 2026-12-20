import Experience, {
  Destroyable,
  Updatable,
} from "@modules/webgl/Experience/Experience";
import Environment from "./Environment";
import BlenderFog from "./BlenderFog";
import BlenderAxes from "./BlenderAxes";
import BlenderGrid from "./BlenderGrid";
import * as THREE from "three";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import BlenderOrbitControls from "@modules/webgl/Experience/three/controls/BlenderOrbitControls";
import type { SideViewAxis } from "./types/view-axis";

type WorldState = {
  helpersPosX: number;
  helpersPosY: number;
  helpersPosZ: number;
};

// * To install three-custom-shader-material (v6.4): git cherry-pick 02dfdbfafffb567a6504616b70f36483e05d5a14
class World implements Updatable, Destroyable {
  public static readonly CONFIG = {
    guiKey: "world-gui-state",
    gridHelper: {
      yShift: 0.01, // ? To avoid z fighting with the floor
    },
    axisHelper: {
      yShift: 0.02, // ? To avoid z fighting with the grid
    },
  } as const;

  private readonly experience: Experience | null;
  public environment?: Environment;
  public fog?: BlenderFog;
  public blenderAxes?: BlenderAxes;
  public blenderGrid?: BlenderGrid;
  private guiRegistry: GUIStateRegistry<WorldState> | null = null;
  private readonly viewDirection = new THREE.Vector3();

  private readonly DEBUG_DEFAULTS: WorldState = {
    helpersPosX: 0,
    helpersPosY: 0,
    helpersPosZ: 0,
  };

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
    this.environment = new Environment();
    this.blenderAxes = new BlenderAxes();
    this.blenderGrid = new BlenderGrid();
    this.updateHelpersPositions();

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

    const { yShift: gridYShift } = World.CONFIG.gridHelper;
    const { yShift: axisYShift } = World.CONFIG.axisHelper;

    this.blenderGrid?.setPosition(new THREE.Vector3(x, y + gridYShift, z));
    this.blenderAxes?.setPosition(new THREE.Vector3(x, y + axisYShift, z));
  };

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

  /** World axis the camera looks along in an orthographic side view, `null` in any other view. */
  private getSideViewAxis(): SideViewAxis | null {
    const { instance } = this.camera;
    if (!(instance instanceof THREE.OrthographicCamera)) return null;

    const { axisAlignedThreshold } = BlenderOrbitControls.CONFIG;
    const { x, z } = instance.getWorldDirection(this.viewDirection);
    if (Math.abs(x) > axisAlignedThreshold) return "x";
    if (Math.abs(z) > axisAlignedThreshold) return "z";

    return null;
  }

  public update(): void {
    const sideViewAxis: SideViewAxis | null = this.getSideViewAxis();
    this.blenderGrid?.setSideViewAxis(sideViewAxis);
    this.blenderAxes?.setSideViewAxis(sideViewAxis);
    this.blenderAxes?.update();
  }

  public destroy(): void {
    this.environment?.destroy();
    this.fog?.destroy();
    this.blenderAxes?.destroy();
    this.blenderGrid?.destroy();
    this.guiRegistry?.dispose();
  }
}

export default World;
