import Experience, { Destroyable } from "@modules/webgl/Experience/Experience";
import * as THREE from "three";
import type GUI from "lil-gui";
import { BlenderFog } from "three-blender-controls";
import type { FogFalloff } from "three-blender-controls";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import { EnvironmentEntity } from "./types/environment-entity";

type EnvironmentState = {
  environmentColor: string;
  fogMatchesClearColor: boolean;
  fogColor: string;
  fogStart: number;
  fogDepth: number;
  fogFalloff: FogFalloff;
};

// * Remove lights: git cherry-pick c647e5364f7b5371c91cba8d7474c25e4623e3b5
class Environment extends EnvironmentEntity implements Destroyable {
  public static readonly CONFIG = {
    guiKey: "environment-gui-state",
    ambientLight: {
      color: "#ffffff",
      intensity: 1,
    },
    fogFalloffs: [
      "quadratic",
      "linear",
      "inverseQuadratic",
    ] satisfies FogFalloff[],
  } as const;

  private readonly experience: Experience | null;
  private ambientLight: THREE.AmbientLight;
  // ? Blender's mist: a world setting, like the clear color.
  private fog: BlenderFog;
  protected override guiRegistry: GUIStateRegistry<EnvironmentState> | null =
    null;

  protected readonly DEBUG_DEFAULTS: EnvironmentState = {
    environmentColor: "#3f3f3f",
    // ? Like Blender's mist, which takes the world color.
    fogMatchesClearColor: true,
    fogColor: "#3f3f3f",
    fogStart: BlenderFog.CONFIG.defaults.start,
    fogDepth: BlenderFog.CONFIG.defaults.depth,
    fogFalloff: BlenderFog.CONFIG.defaults.falloff,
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
    this.setFog();

    this.applyEnvironmentColor();
    if (this.debug?.isActive) {
      this.addDebugFolders();
    }

    console.log("Environment");
  }

  protected updateMaterial(): void {}

  protected setEnvMap(): void {}

  /** Sets the renderer clear color from the current state, and the fog's while it matches. */
  private applyEnvironmentColor = (): void => {
    const { environmentColor } = this.guiRegistry?.state || this.DEBUG_DEFAULTS;
    const threeColor = new THREE.Color(environmentColor);

    this.renderer.instance.setClearColor(threeColor);
    this.applyFogColor();
  };

  /** Fog takes the clear color while "Match clear color" is on, its own color otherwise. */
  private applyFogColor = (): void => {
    const { environmentColor, fogMatchesClearColor, fogColor } =
      this.guiRegistry?.state || this.DEBUG_DEFAULTS;

    const currentFogColor = fogMatchesClearColor ? environmentColor : fogColor;
    this.fog.color.set(currentFogColor);
  };

  private setAmbientLight(): void {
    const { color, intensity } = Environment.CONFIG.ambientLight;
    this.ambientLight = new THREE.AmbientLight(color, intensity);
    this.scene.add(this.ambientLight);
  }

  private setFog(): void {
    const { fogStart, fogDepth, fogFalloff } = this.DEBUG_DEFAULTS;
    this.fog = new BlenderFog({
      start: fogStart,
      depth: fogDepth,
      falloff: fogFalloff,
    });
    this.scene.fog = this.fog;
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

    this.addFogFolder(environmentFolder, registry);
  }

  private addFogFolder(
    environmentFolder: GUI,
    registry: GUIStateRegistry<EnvironmentState>,
  ): void {
    const { state } = registry;
    const { fog } = this;
    const { fogFalloffs } = Environment.CONFIG;
    const fogFolder = environmentFolder.addFolder("Fog");

    fogFolder.add(state, "fogMatchesClearColor").name("Match clear color");
    const fogColorController = fogFolder
      .addColor(state, "fogColor")
      .name("Color");

    registry.bind("fogMatchesClearColor", (v) => {
      // ? The picker does nothing while the fog follows the clear color.
      fogColorController.disable(v);
      this.applyFogColor();
    });
    registry.bind("fogColor", this.applyFogColor);

    fogFolder.add(state, "fogStart").min(0).max(50).step(0.1).name("Start");
    registry.bind("fogStart", (v) => {
      fog.setStart(v);
    });

    fogFolder.add(state, "fogDepth").min(0.1).max(100).step(0.1).name("Depth");
    registry.bind("fogDepth", (v) => {
      fog.setDepth(v);
    });

    fogFolder.add(state, "fogFalloff", fogFalloffs).name("Falloff");
    registry.bind("fogFalloff", (v) => {
      fog.setFalloff(v);
    });
  }

  public destroy(): void {
    this.scene.remove(this.ambientLight);
    if (this.scene.fog === this.fog) this.scene.fog = null;

    this.ambientLight.dispose();

    this.guiRegistry?.dispose();
  }
}

export default Environment;
