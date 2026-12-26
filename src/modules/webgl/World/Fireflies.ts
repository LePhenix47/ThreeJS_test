import { MeshEntity } from "./types/mesh-entity";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import * as THREE from "three";
import Experience, { Destroyable, Updatable } from "../Experience/Experience";

type FirefliesState = {};

class Fireflies extends MeshEntity implements Updatable, Destroyable {
  public static readonly CONFIG = {
    guiKey: "fireflies-gui-state",
  } as const;

  private readonly experience: Experience | null;

  protected readonly DEBUG_DEFAULTS: FirefliesState = {};
  protected guiRegistry?: GUIStateRegistry<FirefliesState> | null = null;

  protected geometry: THREE.PlaneGeometry;
  protected material: THREE.MeshBasicMaterial;
  protected mesh: THREE.Mesh;

  private get debug() {
    return this.experience!.debug;
  }

  constructor() {
    super();

    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.setGeometry();
    this.setMaterial();
    this.setMesh();

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }
  }

  protected setGeometry(): void {}

  protected setMaterial(): void {}

  protected setMesh(): void {}

  public update(): void {}

  public destroy(): void {
    this.guiRegistry?.dispose();

    this.geometry.dispose();
    this.material.dispose();

    this.mesh.dispose();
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
  }
}

export default Fireflies;
