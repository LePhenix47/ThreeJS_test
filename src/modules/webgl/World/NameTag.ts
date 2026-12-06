import * as THREE from "three";
import Experience, {
  Destroyable,
  Updatable,
} from "@modules/webgl/Experience/Experience";
import {
  toCssObjectTransform,
  toCssPerspective,
} from "@/utils/three/css-object-transform";
import { MeshEntity } from "./types/mesh-entity";
import type { NameTagLabelHandle } from "@components/NameTagLabel/NameTagLabel";

/**
 * Oblong box floating above the helmet, with an HTML label kept in sync via `css-object-transform`
 * (a hand-rolled `transform: matrix3d(...)`, same technique `CSS3DRenderer` uses internally) —
 * applied directly to the real label element, no extra wrapper divs, no `pointer-events`
 * lockout, since nothing reparents the element out of React's tree.
 */
class NameTag extends MeshEntity implements Destroyable, Updatable {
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
    // ? The label element's own CSS px size is read as world units before the camera/perspective
    // ? transform is applied — without scaling it down, a ~150px-wide label is a 150-unit object.
    labelScale: 0.01,
    // ? Sits just in front of the box's own front face (half its depth out), not above it —
    // ? avoids z-fighting with the box's own geometry while still reading as "on" the plate.
    labelSurfaceGap: 0.001,
  } as const;

  private readonly experience: Experience;
  protected geometry: THREE.ExtrudeGeometry;
  protected material: THREE.MeshStandardMaterial;
  protected mesh: THREE.Mesh;
  // ? Never added to the scene for rendering — a transform-only child of `mesh` so Three's own
  // ? updateMatrixWorld() keeps its world matrix in sync, same as a CSS3DObject child would.
  private readonly labelAnchor: THREE.Object3D;
  private labelHandle: NameTagLabelHandle | null = null;
  private lastAppliedFov: number | null = null;

  private get scene() {
    return this.experience.scene;
  }

  private get camera() {
    return this.experience.camera;
  }

  private get sizes() {
    return this.experience.sizes;
  }

  private get canvas() {
    return this.experience.canvas;
  }

  private get resources() {
    return this.experience.resources;
  }

  private get world() {
    return this.experience.world;
  }

  constructor() {
    super();
    if (!Experience.instance) throw new Error("Experience instance not found");
    this.experience = Experience.instance;

    this.setGeometry();
    this.setMaterial();
    this.setMesh();
    this.scene.add(this.mesh);

    this.labelAnchor = this.createLabelAnchor();
    this.mesh.add(this.labelAnchor);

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
    shape.absarc(
      halfWidth - radius,
      0,
      radius,
      -Math.PI / 2,
      Math.PI / 2,
      false,
    );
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
    // ? Stays hidden until `update()`'s load-gate flips it visible — otherwise it shows up
    // ? immediately, before the loading backdrop even starts fading out.
    mesh.visible = false;

    this.mesh = mesh;
  }

  private createLabelAnchor(): THREE.Object3D {
    const { labelScale, labelSurfaceGap } = NameTag.CONFIG;
    const { depth } = NameTag.CONFIG.size;

    const anchor = new THREE.Object3D();
    anchor.scale.setScalar(labelScale);
    anchor.position.z = depth / 2 + labelSurfaceGap;

    return anchor;
  }

  /** Stores the label handle and resizes the box's face to match its rendered footprint. */
  public attachLabel(handle: NameTagLabelHandle): void {
    const { labelScale } = NameTag.CONFIG;

    const element = handle.getElement();
    if (element) this.matchGeometryToLabel(element, labelScale);

    this.labelHandle = handle;
  }

  /** Resizes the box's face to the label's actual rendered footprint, so the box reads as a backing plate sized to the label instead of a mismatched prop underneath it. */
  private matchGeometryToLabel(element: HTMLElement, labelScale: number): void {
    const { depth } = NameTag.CONFIG.size;
    const { offsetWidth: width, offsetHeight: height } = element; // ? Dimensions without the transforms

    this.geometry.dispose();

    const geometry = this.createGeometry(
      width * labelScale,
      height * labelScale,
      depth,
    );
    this.mesh.geometry = geometry;
    this.geometry = geometry;
  }

  public update(): void {
    if (!this.labelHandle) return;

    // ? Same gate as LabelManager — stay hidden (both default to hidden) until the loading
    // ? backdrop finishes fading out, instead of showing up over content that isn't ready yet.
    if (
      !this.resources.allLoaded ||
      !this.world.loadingPlaneBackdrop.revealAnimationFinished
    )
      return;

    this.mesh.visible = true;

    const { instance: cameraInstance } = this.camera;
    const { width, height } = this.sizes;

    const cameraFovCss: number = toCssPerspective(cameraInstance, height);
    this.syncPerspective(cameraFovCss);

    const transform: string = toCssObjectTransform(
      this.labelAnchor,
      cameraInstance,
      {
        width,
        height,
      },
    );

    this.labelHandle.setTransform(transform, true);
  }

  /** Only touches the DOM when the derived focal length actually changed (camera fov / resize), not every frame. */
  private syncPerspective(fov: number): void {
    if (this.lastAppliedFov === fov) return;

    const container = this.canvas.parentElement;
    if (!container) return;

    container.style.setProperty("--_name-tag-perspective", `${fov}px`);
    this.lastAppliedFov = fov;
  }

  public destroy(): void {
    const container = this.canvas.parentElement;
    if (container) container.style.removeProperty("--_name-tag-perspective");

    this.geometry.dispose();
    this.material.dispose();
    this.scene.remove(this.mesh);
  }
}

export default NameTag;
