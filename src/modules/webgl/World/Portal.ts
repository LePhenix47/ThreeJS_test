import Experience, { Destroyable, Updatable } from "../Experience/Experience";
import { GltfEntity } from "./types/gltf-entity";
import * as THREE from "three";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";

type PortalState = {
  visibility: boolean;
};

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
  };
  protected guiRegistry: GUIStateRegistry<PortalState> | null = null;

  private bakedTexture: THREE.Texture;
  private bakedMaterial: THREE.MeshBasicMaterial;
  private poleLightsMaterial: THREE.MeshStandardMaterial;
  private portalMaterial: THREE.MeshStandardMaterial;
  protected model: THREE.Group;

  private bakedMesh: THREE.Mesh;
  private poleLightMeshes: THREE.Mesh[];
  private portalMesh: THREE.Mesh;

  private get scene() {
    return this.experience!.scene;
  }

  private get resources() {
    return this.experience!.resources;
  }

  private get debug() {
    return this.experience!.debug;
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
    this.setVisibility();

    this.scene.add(this.model);

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }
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
    const { color, intensity } = Portal.CONFIG.blender.emissive;

    const portalMaterial = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: intensity,
    });

    this.portalMaterial = portalMaterial;
  }

  protected setModel(): void {
    const { baked, poleLights, portal } = Portal.CONFIG.blender.meshNames;

    const gltf = this.resources.getGltf("portal");

    const model = gltf.scene;

    const bakedMesh = Portal.getMeshByName(model, baked);
    bakedMesh.material = this.bakedMaterial;
    this.bakedMesh = bakedMesh;

    const poleLightMeshes = poleLights.map((name) =>
      Portal.getMeshByName(model, name),
    );

    for (const poleLightMesh of poleLightMeshes) {
      poleLightMesh.material = this.poleLightsMaterial; // ? materials
    }
    this.poleLightMeshes = poleLightMeshes; // ? save meshes

    const portalMesh = Portal.getMeshByName(model, portal);
    portalMesh.material = this.portalMaterial;
    this.portalMesh = portalMesh;

    this.model = model;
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
  }

  public update(): void {}

  public destroy(): void {
    this.destroyModel();
  }
}

export default Portal;
