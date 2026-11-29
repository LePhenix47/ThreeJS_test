import * as THREE from "three";
import { CSS3DObject } from "three/examples/jsm/Addons.js";
import Experience, { Destroyable } from "@modules/webgl/Experience/Experience";
import { MeshEntity } from "./types/mesh-entity";

/** Oblong box floating above the helmet. Carries a CSS3DObject-wrapped HTML label as a child, so the label inherits the box's full world matrix (position, rotation, perspective distortion) with no manual sync. */
class NameTag extends MeshEntity implements Destroyable {
  public static readonly CONFIG = {
    size: {
      width: 0.6,
      height: 0.2,
      depth: 0.1,
    },
    rotationYDeg: 90,
    position: {
      x: 0,
      y: 2.2,
      z: 0,
    },
    color: "#ffffff",
    // ? CSS3DObject elements are 1 world-unit = 1 CSS px with no built-in scale conversion —
    // ? without shrinking it down, a ~150px-wide label would dwarf a box this size.
    labelScale: 0.01,
    labelOffsetY: 0.3,
  } as const;

  private readonly experience: Experience;
  protected geometry: THREE.BoxGeometry;
  protected material: THREE.MeshStandardMaterial;
  protected mesh: THREE.Mesh;
  private labelObject: CSS3DObject | null = null;

  private get scene() {
    return this.experience.scene;
  }

  constructor() {
    super();
    if (!Experience.instance) throw new Error("Experience instance not found");
    this.experience = Experience.instance;

    this.setGeometry();
    this.setMaterial();
    this.setMesh();
    this.scene.add(this.mesh);

    console.log("NameTag");
  }

  protected setGeometry(): void {
    const { width, height, depth } = NameTag.CONFIG.size;
    this.geometry = new THREE.BoxGeometry(width, height, depth);
  }

  protected setMaterial(): void {
    const { color } = NameTag.CONFIG;
    this.material = new THREE.MeshStandardMaterial({ color });
  }

  protected setMesh(): void {
    const { rotationYDeg } = NameTag.CONFIG;
    const { x, y, z } = NameTag.CONFIG.position;

    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.position.set(x, y, z);

    mesh.rotation.y = THREE.MathUtils.degToRad(rotationYDeg);

    this.mesh = mesh;
  }

  /** Wraps `element` in a CSS3DObject and parents it to the box, so it inherits the box's world matrix every frame via CSSRenderer. */
  public attachLabel(element: HTMLElement): void {
    const { labelScale, labelOffsetY } = NameTag.CONFIG;

    const labelObject = new CSS3DObject(element);
    labelObject.scale.setScalar(labelScale);
    labelObject.position.y = labelOffsetY;
    this.mesh.add(labelObject);

    this.labelObject = labelObject;
  }

  public destroy(): void {
    this.labelObject?.element.remove();

    this.geometry.dispose();
    this.material.dispose();
    this.scene.remove(this.mesh);
  }
}

export default NameTag;
