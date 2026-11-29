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
    segments: 8,
    // ? CSS3DObject elements are 1 world-unit = 1 CSS px with no built-in scale conversion —
    // ? without shrinking it down, a ~150px-wide label would dwarf a box this size.
    labelScale: 0.01,
    // ? Sits just in front of the box's own front face (half its depth out), not above it —
    // ? avoids z-fighting with the box's own geometry while still reading as "on" the plate.
    labelSurfaceGap: 0.01,
  } as const;

  private readonly experience: Experience;
  protected geometry: THREE.ExtrudeGeometry;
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
    this.geometry = this.createGeometry(width, height, depth);
  }

  /**
   * A flat stadium/pill outline extruded by `depth`, not a `RoundedBoxGeometry` — rounding
   * all 12 box edges uniformly also curves the front/back faces, reading as a 3D capsule
   * instead of the label's actual shape: a flat rounded rectangle with sharp front/back faces.
   */
  private createGeometry(
    width: number,
    height: number,
    depth: number,
  ): THREE.ExtrudeGeometry {
    const { segments } = NameTag.CONFIG;

    const halfWidth = width / 2;
    const halfHeight = height / 2;
    // ? min(halfWidth, halfHeight), same auto-clamp-to-shortest-side CSS border-radius does —
    // ? radius === halfHeight for a typical wide pill gives true semicircular ends.
    const radius = Math.min(halfWidth, halfHeight);

    const shape = new THREE.Shape();
    shape.moveTo(-halfWidth + radius, -halfHeight);
    shape.lineTo(halfWidth - radius, -halfHeight);
    shape.absarc(halfWidth - radius, 0, radius, -Math.PI / 2, Math.PI / 2, false);
    shape.lineTo(-halfWidth + radius, halfHeight);
    shape.absarc(
      -halfWidth + radius,
      0,
      radius,
      Math.PI / 2,
      (3 * Math.PI) / 2,
      false,
    );
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: segments,
    });
    // ? ExtrudeGeometry spans z = 0..depth by default — recenter to match the rest of this
    // ? class treating the geometry as centered on its own local origin.
    geometry.translate(0, 0, -depth / 2);

    return geometry;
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
    const { labelScale, labelSurfaceGap } = NameTag.CONFIG;
    const { depth } = NameTag.CONFIG.size;

    this.matchGeometryToLabel(element, labelScale);

    const labelObject = new CSS3DObject(element);
    labelObject.scale.setScalar(labelScale);
    labelObject.position.z = depth / 2 + labelSurfaceGap;
    this.mesh.add(labelObject);

    this.labelObject = labelObject;
  }

  /** Resizes the box's face to the label's actual rendered footprint, so the box reads as a backing plate sized to the label instead of a mismatched prop underneath it. */
  private matchGeometryToLabel(element: HTMLElement, labelScale: number): void {
    const { depth } = NameTag.CONFIG.size;
    const { width, height } = element.getBoundingClientRect();

    this.geometry.dispose();

    const geometry = this.createGeometry(
      width * labelScale,
      height * labelScale,
      depth,
    );
    this.mesh.geometry = geometry;
    this.geometry = geometry;
  }

  public destroy(): void {
    this.labelObject?.element.remove();

    this.geometry.dispose();
    this.material.dispose();
    this.scene.remove(this.mesh);
  }
}

export default NameTag;
