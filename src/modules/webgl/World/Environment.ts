import Experience, { Destroyable } from "@modules/webgl/Experience/Experience";
import * as THREE from "three";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import { EnvironmentEntity } from "./types/environment-entity";

type EnvironmentState = {
  environmentColor: string;
};

// * Remove lights: git cherry-pick c647e5364f7b5371c91cba8d7474c25e4623e3b5
class Environment extends EnvironmentEntity implements Destroyable {
  public static readonly CONFIG = {
    guiKey: "environment-gui-state",
    ambientLight: {
      color: "#ffffff",
      intensity: 1,
    },
  } as const;

  private readonly experience: Experience | null;
  private ambientLight: THREE.AmbientLight;
  protected override guiRegistry: GUIStateRegistry<EnvironmentState> | null =
    null;

  protected readonly DEBUG_DEFAULTS: EnvironmentState = {
    environmentColor: "#3f3f3f",
  };

  protected envMapTexture: THREE.Texture | THREE.CubeTexture | null = null;

  private get scene() {
    return this.experience!.scene;
  }

  private get debug() {
    return this.experience!.debug;
  }

  private get renderer() {
    return this.experience!.renderer;
  }

  constructor() {
    super();
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.scene.background = this.envMapTexture;
    this.scene.environment = this.envMapTexture;

    this.setAmbientLight();

    this.applyEnvironmentColor();
    if (this.debug?.isActive) {
      this.addDebugFolders();
    }

    console.log("Environment");
  }

  protected updateMaterial(): void {}

  protected setEnvMap(): void {}

  /** Sets the renderer clear color from the current state. */
  private applyEnvironmentColor = (): void => {
    const { environmentColor } = this.guiRegistry?.state || this.DEBUG_DEFAULTS;
    const threeColor = new THREE.Color(environmentColor);

    this.renderer.instance.setClearColor(threeColor);
  };

  private setAmbientLight(): void {
    const { color, intensity } = Environment.CONFIG.ambientLight;
    this.ambientLight = new THREE.AmbientLight(color, intensity);
    this.scene.add(this.ambientLight);
  }

  protected override addDebugFolders(): void {
    const { guiKey } = Environment.CONFIG;
    const registry = new GUIStateRegistry<EnvironmentState>(
      guiKey,
      this.DEBUG_DEFAULTS,
    );
    this.guiRegistry = registry;

    const { state } = registry;
    const { gui } = this.debug;

    const environmentFolder = gui.addFolder("Environment");
    environmentFolder
      .addColor(state, "environmentColor")
      .name("Renderer clear color");
    registry.bind("environmentColor", this.applyEnvironmentColor);
  }

  public destroy(): void {
    this.scene.remove(this.ambientLight);

    this.ambientLight.dispose();

    this.guiRegistry?.dispose();
  }
}

export default Environment;
