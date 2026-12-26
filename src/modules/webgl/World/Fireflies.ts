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

type FirefliesState = {};

type FirefliesUniforms = MapAsUniforms<{}>;
type FirefliesAttributes = MapAsAttributes<"position">;

class Fireflies extends PointsEntity implements Updatable, Destroyable {
  public static readonly CONFIG = {
    guiKey: "fireflies-gui-state",
    count: 50,
  } as const;

  private readonly experience: Experience | null;

  protected readonly DEBUG_DEFAULTS: FirefliesState = {};
  protected guiRegistry?: GUIStateRegistry<FirefliesState> | null = null;

  private uniforms: FirefliesUniforms;

  protected geometry: THREE.BufferGeometry<FirefliesAttributes>;
  protected material: THREE.PointsMaterial;

  protected points: THREE.Points;

  private get scene() {
    return this.experience!.scene;
  }

  private get debug() {
    return this.experience!.debug;
  }

  constructor() {
    super();

    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.setGeometry();
    this.setMaterial();
    this.setPoints();

    this.scene.add(this.points);

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }
  }

  protected setGeometry(): void {
    const { count } = Fireflies.CONFIG;

    const geometry = new THREE.BufferGeometry<FirefliesAttributes>();

    const vec3Stride: number = Enum.length(SpaceEnum);

    const positionArray = new Float32Array(count * vec3Stride);

    for (let i = 0; i < count; i++) {
      const i3: number = i * vec3Stride;

      positionArray[i3 + SpaceEnum.X] = randomInRange({ min: -2, max: 2 });
      positionArray[i3 + SpaceEnum.Y] = randomInRange({ min: 0, max: 1.5 });
      positionArray[i3 + SpaceEnum.Z] = randomInRange({ min: -2, max: 2 });
    }

    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(positionArray, vec3Stride),
    );

    this.geometry = geometry;
  }

  protected setMaterial(): void {
    const {} = Fireflies.CONFIG;

    this.uniforms = {};

    this.material = new THREE.PointsMaterial({
      size: 0.1,
      sizeAttenuation: true,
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
  }
}

export default Fireflies;
