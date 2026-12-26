import { MeshEntity } from "./types/mesh-entity";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import * as THREE from "three";
import Experience, { Destroyable, Updatable } from "../Experience/Experience";
import { MapAsUniforms } from "./types/uniforms";
import Enum from "@/utils/enums";
import { SpaceEnum } from "@/utils/enums/space-color";
import { randomInRange } from "@/utils/numbers/range";
import { MapAsAttributes } from "./types/attributes";
import { PointsEntity } from "./types/points-entity";
import type { BoundingBox3D } from "@/utils/measures/bounding-box";

import vertexShader from "@shaders/fireflies/vertex.glsl";
import fragmentShader from "@shaders/fireflies/fragment.glsl";
import { GlobalUniformsValues } from "../Experience/utils/GlobalUniforms";

type FirefliesState = {
  uSize: number;
  uSharpness: number;
};

type FirefliesUniforms = MapAsUniforms<{
  uSize: FirefliesState["uSize"];
  uSharpness: FirefliesState["uSharpness"];
  uIsPerspective: boolean;
}> &
  GlobalUniformsValues;

type FirefliesAttributes = MapAsAttributes<"position" | "aRandomScale">;

type FirefliesOptions = {
  /**  Area the fireflies spawn in */
  bounds: BoundingBox3D;
};

class Fireflies extends PointsEntity implements Updatable, Destroyable {
  public static readonly CONFIG = {
    guiKey: "fireflies-gui-state",
    count: 50,
    areaInsetOffset: {
      x: 2,
      y: 2,
      z: 2,
    },
  } as const;

  private readonly experience: Experience | null;
  private readonly bounds: BoundingBox3D;

  protected readonly DEBUG_DEFAULTS: FirefliesState = {
    uSize: 0.1,
    uSharpness: 0.2,
  };
  protected guiRegistry?: GUIStateRegistry<FirefliesState> | null = null;

  private uniforms: FirefliesUniforms;

  protected geometry: THREE.BufferGeometry<FirefliesAttributes>;
  protected material: THREE.ShaderMaterial;

  protected points: THREE.Points;

  private get scene() {
    return this.experience!.scene;
  }

  private get debug() {
    return this.experience!.debug;
  }

  private get camera() {
    return this.experience!.camera;
  }

  private get globalUniforms() {
    return this.experience!.globalUniforms.uniforms;
  }

  constructor({ bounds }: FirefliesOptions) {
    super();

    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    // ? Stored instead of passed to setGeometry() since PointsEntity declares it without params
    this.bounds = bounds;

    this.setGeometry();
    this.setMaterial();
    this.setPoints();

    this.scene.add(this.points);

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }
  }

  protected setGeometry(): void {
    const { count, areaInsetOffset } = Fireflies.CONFIG;
    const { min, max } = this.bounds;

    const geometry = new THREE.BufferGeometry<FirefliesAttributes>();

    const vec3Stride: number = Enum.length(SpaceEnum);

    const positionArray = new Float32Array(count * vec3Stride);
    const randomScalesArray = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const i3: number = i * vec3Stride;

      randomScalesArray[i] = randomInRange({
        min: 1 / 4,
        max: 4,
      });

      positionArray[i3 + SpaceEnum.X] = randomInRange({
        min: min.x - areaInsetOffset.x,
        max: max.x + areaInsetOffset.x,
      });

      positionArray[i3 + SpaceEnum.Y] = randomInRange({
        min: min.y - areaInsetOffset.y,
        max: max.y + areaInsetOffset.y,
      });

      positionArray[i3 + SpaceEnum.Z] = randomInRange({
        min: min.z - areaInsetOffset.z,
        max: max.z + areaInsetOffset.z,
      });
    }

    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(positionArray, vec3Stride),
    );

    geometry.setAttribute(
      "aRandomScale",
      new THREE.BufferAttribute(randomScalesArray, 1),
    );

    this.geometry = geometry;
  }

  protected setMaterial(): void {
    const {} = Fireflies.CONFIG;
    const { uSize, uSharpness } = this.DEBUG_DEFAULTS;

    this.uniforms = {
      uSize: new THREE.Uniform(uSize),
      uSharpness: new THREE.Uniform(uSharpness),
      uIsPerspective: new THREE.Uniform(this.camera.controls.isPerspective),
      ...this.globalUniforms,
    };

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  protected setPoints(): void {
    this.points = new THREE.Points(this.geometry, this.material);
  }

  public update(): void {}

  public destroy(): void {
    this.guiRegistry?.dispose();

    this.geometry.dispose();
    this.material.dispose();

    this.points.dispose();
  }

  protected addDebugFolders(): void {
    const { guiKey } = Fireflies.CONFIG;

    const registry = new GUIStateRegistry<FirefliesState>(
      guiKey,
      this.DEBUG_DEFAULTS,
    );

    this.guiRegistry = registry;

    const { state } = registry;

    const folder = this.debug.gui.addFolder("Fireflies");

    folder.add(state, "uSize").min(0.01).max(1).step(0.01);
    registry.bind("uSize", (v) => {
      this.uniforms.uSize.value = v;
    });

    folder.add(state, "uSharpness").min(0.01).max(1).step(0.01);
    registry.bind("uSharpness", (v) => {
      this.uniforms.uSharpness.value = v;
    });
  }
}

export default Fireflies;
