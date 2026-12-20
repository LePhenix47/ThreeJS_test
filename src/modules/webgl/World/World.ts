import Experience, {
  Destroyable,
  Updatable,
} from "@modules/webgl/Experience/Experience";
import Environment from "./Environment";
import BlenderViewportGui from "./BlenderViewportGui";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import { BlenderViewport } from "@lib/blender-controls";

type WorldState = {
  helpersPosX: number;
  helpersPosY: number;
  helpersPosZ: number;
};

// * To install three-custom-shader-material (v6.4): git cherry-pick 02dfdbfafffb567a6504616b70f36483e05d5a14
class World implements Updatable, Destroyable {
  public static readonly CONFIG = {
    guiKey: "world-gui-state",
  } as const;

  private readonly experience: Experience | null;
  public environment?: Environment;
  public viewport: BlenderViewport;
  private viewportGui: BlenderViewportGui | null = null;
  private guiRegistry: GUIStateRegistry<WorldState> | null = null;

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

  private get scene() {
    return this.experience!.scene;
  }

  private get renderer() {
    return this.experience!.renderer;
  }

  constructor() {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.environment = new Environment();
    // ? Blender's background, grid, axes and fog, kept in sync with the camera controls.
    this.viewport = new BlenderViewport({
      scene: this.scene,
      controls: this.camera.controls,
      renderer: this.renderer.instance,
    });
    this.updateHelpersPositions();

    if (this.debug?.isActive) {
      this.addDebugFolders();
      this.viewportGui = new BlenderViewportGui(this.viewport, this.debug.gui);
    }

    console.log("World");
  }

  private updateHelpersPositions = (): void => {
    const {
      helpersPosX: x,
      helpersPosY: y,
      helpersPosZ: z,
    } = this.guiRegistry?.state || this.DEBUG_DEFAULTS;

    this.viewport.setPosition({ x, y, z });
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

  // ? The viewport follows the controls by itself, nothing to do per frame yet.
  public update(): void {}

  public destroy(): void {
    this.environment?.destroy();
    this.viewportGui?.destroy();
    this.viewport.dispose();
    this.guiRegistry?.dispose();
  }
}

export default World;
