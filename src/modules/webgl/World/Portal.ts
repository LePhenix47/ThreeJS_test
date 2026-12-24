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
    bakedTextureColor: "#ffffff",
    emissiveMaterialIntensity: 20,
  } as const;

  private readonly experience: Experience | null;

  protected readonly DEBUG_DEFAULTS: PortalState = {
    visibility: true,
  };
  protected guiRegistry: GUIStateRegistry<PortalState> | null = null;

  private bakedTexture: THREE.Texture;
  private bakedMaterial: THREE.Material;
  private emissiveMaterial: THREE.Material;
  protected model: THREE.Group;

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

    this.setEmissiveMaterial();

    this.setModel();
    this.setVisibility();

    this.scene.add(this.model);

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }
  }

  private setBakedTexture(): void {
    const { baked } = this.resources.getShaderTextures("bakedTexture");

    baked.wrapS = THREE.ClampToEdgeWrapping;
    baked.wrapT = THREE.ClampToEdgeWrapping;

    baked.colorSpace = THREE.SRGBColorSpace;

    baked.flipY = false; // ? by default it's flipped

    this.bakedTexture = baked;
  }

  private setBakedMaterial(): void {
    const { bakedTextureColor } = Portal.CONFIG;
    const bakedMaterial = new THREE.MeshBasicMaterial({
      color: bakedTextureColor,
      map: this.bakedTexture,
    });

    this.bakedMaterial = bakedMaterial;
  }

  private setEmissiveMaterial(): void {
    const { bakedTextureColor, emissiveMaterialIntensity } = Portal.CONFIG;

    const emissiveMaterial = new THREE.MeshStandardMaterial({
      color: bakedTextureColor,
      emissive: bakedTextureColor,
      emissiveIntensity: emissiveMaterialIntensity,
    });

    this.emissiveMaterial = emissiveMaterial;
  }

  protected setModel(): void {
    const gltf = this.resources.getGltf("portal");

    const model = gltf.scene;

    console.group("Blender GLTF children");
    model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;

      const isEmissionMesh = child.name.startsWith("Emissive");

      if (isEmissionMesh) {
        console.log(child);
        child.material = this.emissiveMaterial;
        return;
      }

      child.material = this.bakedMaterial;
    });
    console.groupEnd();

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
