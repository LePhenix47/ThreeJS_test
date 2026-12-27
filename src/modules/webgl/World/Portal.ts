import Experience, { Destroyable, Updatable } from "../Experience/Experience";
import { GltfEntity } from "./types/gltf-entity";
import * as THREE from "three";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import {
  getBoundingBox3D,
  type BoundingBox3D,
} from "@/utils/measures/bounding-box";
import { MapAsUniforms } from "./types/uniforms";

import vertexShader from "@shaders/portal/vertex.glsl";
import fragmentShader from "@shaders/portal/fragment.glsl";
import { GlobalUniformsValues } from "../Experience/utils/GlobalUniforms";

type PortalState = {
  visibility: boolean;
  uColorStart: string;
  uColorEnd: string;
};

type PortalUniforms = MapAsUniforms<{
  uColorStart: THREE.Color;
  uColorEnd: THREE.Color;
}> &
  GlobalUniformsValues;

class Portal extends GltfEntity implements Updatable, Destroyable {
  public static CONFIG = {
    guiKey: "portal-gui-state",
    blender: {
      meshNames: {
        baked: "MergedMesh",
        poleLights: ["EmissiveLamp001", "EmissiveLamp002"],
        portal: "EmissivePortalEntrance",
      },
      emissive: {
        color: "#ffffff",
        intensity: 20,
      },
      baked: {
        color: "#ffffff",
      },
    },
  } as const;

  private readonly experience: Experience | null;

  protected readonly DEBUG_DEFAULTS: PortalState = {
    visibility: true,
    uColorStart: "#ff0000",
    uColorEnd: "#0000ff",
  };
  protected guiRegistry: GUIStateRegistry<PortalState> | null = null;

  private bakedTexture: THREE.Texture;
  private bakedMaterial: THREE.MeshBasicMaterial;
  private poleLightsMaterial: THREE.MeshStandardMaterial;
  private portalMaterial: THREE.ShaderMaterial;
  protected model: THREE.Group;

  private bakedMesh: THREE.Mesh;
  private poleLightMeshes: THREE.Mesh[];
  private portalMesh: THREE.Mesh;

  private uniforms: PortalUniforms;

  private get scene() {
    return this.experience!.scene;
  }

  private get resources() {
    return this.experience!.resources;
  }

  private get debug() {
    return this.experience!.debug;
  }

  private get globalUniforms() {
    return this.experience!.globalUniforms.uniforms;
  }

  constructor() {
    super();

    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.setBakedTexture();
    this.setBakedMaterial();

    this.setPoleLightsMaterial();
    this.setPortalMaterial();

    this.setModel();
    this.setMeshes();
    this.applyMaterials();
    this.setVisibility();

    this.scene.add(this.model);

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }
  }

  /** Returns the world-space bounding box of the baked mesh. */
  public getBoundingBox(): BoundingBox3D {
    return getBoundingBox3D(this.bakedMesh);
  }

  private setBakedTexture(): void {
    const { baked } = this.resources.getShaderTextures("bakedTexture");

    baked.colorSpace = THREE.SRGBColorSpace;

    baked.flipY = false; // ? by default it's flipped

    this.bakedTexture = baked;
  }

  private setBakedMaterial(): void {
    const { color } = Portal.CONFIG.blender.baked;
    const bakedMaterial = new THREE.MeshBasicMaterial({
      color,
      map: this.bakedTexture,
    });

    this.bakedMaterial = bakedMaterial;
  }

  private setPoleLightsMaterial(): void {
    const { color, intensity } = Portal.CONFIG.blender.emissive;

    const poleLightsMaterial = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: intensity,
    });

    this.poleLightsMaterial = poleLightsMaterial;
  }

  private setPortalMaterial(): void {
    const { uColorStart, uColorEnd } = this.DEBUG_DEFAULTS;
    this.uniforms = {
      uColorStart: {
        value: new THREE.Color(uColorStart),
      },
      uColorEnd: {
        value: new THREE.Color(uColorEnd),
      },
      ...this.globalUniforms,
    };

    const portalMaterial = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader,
      side: THREE.DoubleSide,
    });

    this.portalMaterial = portalMaterial;
  }

  protected setModel(): void {
    const gltf = this.resources.getGltf("portal");

    this.model = gltf.scene;
  }

  /** Looks up the baked, pole light and portal meshes in the model by their Blender names. */
  private setMeshes(): void {
    const { baked, poleLights, portal } = Portal.CONFIG.blender.meshNames;

    this.bakedMesh = Portal.getMeshByName(this.model, baked);

    this.poleLightMeshes = poleLights.map((name) =>
      Portal.getMeshByName(this.model, name),
    );

    this.portalMesh = Portal.getMeshByName(this.model, portal);
  }

  /** Assigns the baked, pole light and portal materials to their meshes. */
  private applyMaterials(): void {
    this.bakedMesh.material = this.bakedMaterial;

    for (const poleLightMesh of this.poleLightMeshes) {
      poleLightMesh.material = this.poleLightsMaterial;
    }

    this.portalMesh.material = this.portalMaterial;
  }

  private setVisibility = (): void => {
    const { visibility } = this.guiRegistry?.state || this.DEBUG_DEFAULTS;

    this.model.visible = visibility;
  };

  protected addDebugFolders(): void {
    const { guiKey } = Portal.CONFIG;

    const registry = new GUIStateRegistry<PortalState>(
      guiKey,
      this.DEBUG_DEFAULTS,
    );

    this.guiRegistry = registry;

    const { state } = registry;

    const portalFolder = this.debug.gui.addFolder("Portal");

    portalFolder.add(state, "visibility");
    registry.bind("visibility", this.setVisibility);

    portalFolder.addColor(state, "uColorStart");
    registry.bind("uColorStart", (v) => {
      this.uniforms.uColorStart.value.set(v);
    });

    portalFolder.addColor(state, "uColorEnd");
    registry.bind("uColorEnd", (v) => {
      this.uniforms.uColorEnd.value.set(v);
    });
  }

  public update(): void {}

  public destroy(): void {
    this.destroyModel();
  }
}

export default Portal;
