import * as THREE from "three";
import Experience, { Destroyable } from "@modules/webgl/Experience/Experience";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import Enum from "@/utils/enums";

/**
 * Falloff curve applied to the linear start→depth ramp, mirroring Blender's mist pass.
 * Values are the exponent passed to `pow()`: quadratic is the default, smoothest transition.
 */
enum FogFalloffEnum {
  quadratic = 2,
  linear = 1,
  inverseQuadratic = 0.5,
}

type FogState = {
  color: string;
  start: number;
  depth: number;
  falloff: keyof typeof FogFalloffEnum;
};

class BlenderFog implements Destroyable {
  public static readonly CONFIG = {
    guiKey: "blender-fog-gui-state",
  } as const;

  private readonly experience: Experience | null;
  private sceneFog: THREE.Fog;
  private guiRegistry: GUIStateRegistry<FogState> | null = null;

  /** Shared with every material patched via `applyTo`, so one GUI change updates them all. */
  private readonly customUniforms = {
    uFogFalloffExponent: { value: FogFalloffEnum.quadratic as number },
  };

  private readonly DEBUG_DEFAULTS: FogState = {
    color: "#3f3f3f",
    start: 5,
    depth: 100,
    falloff: "quadratic",
  };

  private get scene() {
    return this.experience!.scene;
  }

  private get debug() {
    return this.experience!.debug;
  }

  constructor() {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.setFog();

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }

    console.log("BlenderFog");
  }

  private setFog(): void {
    const { color, start, depth, falloff } = this.DEBUG_DEFAULTS;

    const sceneFog = new THREE.Fog(color, start, start + depth);
    this.scene.fog = sceneFog;
    this.sceneFog = sceneFog;

    this.customUniforms.uFogFalloffExponent.value = FogFalloffEnum[falloff];
  }

  /**
   * Patches `material`'s compiled fog chunk to use Blender's mist falloff
   * (`pow(fac, exponent)`) instead of Three.js's built-in `smoothstep`. Call once per material
   * that should receive fog.
   */
  public applyTo(material: THREE.MeshStandardMaterial): void {
    material.fog = true;

    const previousOnBeforeCompile = material.onBeforeCompile;
    material.onBeforeCompile = (params, renderer) => {
      previousOnBeforeCompile(params, renderer);

      params.uniforms.uFogFalloffExponent =
        this.customUniforms.uFogFalloffExponent;

      params.fragmentShader = params.fragmentShader.replace(
        /* glsl */ `#include <common>`,
        /* glsl */ `
        #include <common>
        uniform float uFogFalloffExponent;
        `,
      );

      params.fragmentShader = params.fragmentShader.replace(
        /* glsl */ `#include <fog_fragment>`,
        /* glsl */ `
        #ifdef USE_FOG
        float fogFactor = clamp( ( vFogDepth - fogNear ) / ( fogFar - fogNear ), 0.0, 1.0 );
        fogFactor = pow( fogFactor, uFogFalloffExponent );
        gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
        #endif
        `,
      );
    };

    material.needsUpdate = true;
  }

  private addDebugFolders(): void {
    const { guiKey } = BlenderFog.CONFIG;
    const registry = new GUIStateRegistry<FogState>(
      guiKey,
      this.DEBUG_DEFAULTS,
    );
    this.guiRegistry = registry;

    const { state } = registry;
    const { gui } = this.debug;

    const fogFolder = gui.addFolder("Fog");

    fogFolder.addColor(state, "color").name("Color");
    registry.bind("color", (v) => {
      this.sceneFog.color.set(v);
    });

    fogFolder.add(state, "start").min(0).max(50).step(0.1).name("Start");
    registry.bind("start", (v) => {
      this.sceneFog.near = v;
      this.sceneFog.far = v + state.depth;
    });

    fogFolder.add(state, "depth").min(0.1).max(100).step(0.1).name("Depth");
    registry.bind("depth", (v) => {
      this.sceneFog.far = state.start + v;
    });

    const falloffValues = Enum.keys(FogFalloffEnum);
    fogFolder.add(state, "falloff", falloffValues).name("Falloff");
    registry.bind("falloff", (v) => {
      this.customUniforms.uFogFalloffExponent.value = FogFalloffEnum[v];
    });
  }

  public destroy(): void {
    this.scene.fog = null;
    this.guiRegistry?.dispose();
  }
}

export default BlenderFog;
