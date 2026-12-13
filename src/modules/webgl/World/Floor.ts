import Experience, { Destroyable } from "@modules/webgl/Experience/Experience";
import * as THREE from "three";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import { SideEnum } from "@/utils/enums/three";
import Enum from "@/utils/enums";
import { MeshEntity } from "./types/mesh-entity";
import BlenderFog from "./BlenderFog";

type FloorState = {
  color: string;
  wireframe: boolean;
  side: keyof typeof SideEnum;
  subdivisions: number;
};

// * Remove floor: git cherry-pick efa6084a40c6e486ff217fc8d5ce5136be2005a7
class Floor extends MeshEntity implements Destroyable {
  public static readonly CONFIG = {
    guiKey: "floor-gui-state",
    geometry: {
      size: 2 ** 12,
    },
    material: {
      metalness: 0.3,
      roughness: 0.4,
    },
  } as const;

  private readonly experience: Experience | null;

  protected geometry: THREE.PlaneGeometry;
  protected material: THREE.MeshStandardMaterial;
  protected mesh: THREE.Mesh;

  protected override guiRegistry: GUIStateRegistry<FloorState> | null = null;

  protected readonly DEBUG_DEFAULTS: FloorState = {
    color: "#777777",
    wireframe: false,
    side: "double",
    subdivisions: 1,
  };

  private get scene() {
    return this.experience!.scene;
  }

  private get debug() {
    return this.experience!.debug;
  }

  constructor(fog: BlenderFog) {
    super();

    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.setGeometry();
    this.setMaterial();
    this.setMesh();

    fog.applyTo(this.material);

    this.scene.add(this.mesh);

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }

    console.log("Floor");
  }

  protected setGeometry(): void {
    const { subdivisions } = this.DEBUG_DEFAULTS;
    const { size } = Floor.CONFIG.geometry;

    this.geometry = new THREE.PlaneGeometry(
      size,
      size,
      subdivisions,
      subdivisions,
    );
  }

  protected setMaterial(): void {
    const { color, side, wireframe } = this.DEBUG_DEFAULTS;
    const { metalness, roughness } = Floor.CONFIG.material;

    this.material = new THREE.MeshStandardMaterial({
      color,
      wireframe,
      metalness,
      roughness,
      side: SideEnum[side],
    });
  }

  protected setMesh(): void {
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.rotation.x = THREE.MathUtils.degToRad(-90);
    this.mesh.receiveShadow = true;
  }

  protected override addDebugFolders(): void {
    const { guiKey } = Floor.CONFIG;
    const registry = new GUIStateRegistry<FloorState>(
      guiKey,
      this.DEBUG_DEFAULTS,
    );
    this.guiRegistry = registry;

    const { state } = registry;
    const { gui } = this.debug;

    const floorFolder = gui.addFolder("Floor");

    floorFolder.addColor(state, "color").name("Color");
    registry.bind("color", (v) => {
      this.material.color.set(v);
    });

    floorFolder.add(state, "wireframe").name("Wireframe");
    registry.bind("wireframe", (v) => {
      this.material.wireframe = v;
    });

    const sideValues = Enum.keys(SideEnum);
    floorFolder.add(state, "side", sideValues).name("Side");
    registry.bind("side", (v) => {
      this.material.side = SideEnum[v];
    });

    floorFolder
      .add(state, "subdivisions")
      .step(1)
      .min(1)
      .max(100)
      .name("Subdivisions")
      .onFinishChange(
        registry.bindFinal("subdivisions", (segments) => {
          const { size } = Floor.CONFIG.geometry;

          this.mesh.geometry.dispose();
          this.mesh.geometry = new THREE.PlaneGeometry(
            size,
            size,
            segments,
            segments,
          );
        }),
      );
  }

  public destroy(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.scene.remove(this.mesh);
    this.guiRegistry?.dispose();
  }
}

export default Floor;
