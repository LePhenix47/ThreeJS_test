import * as THREE from "three";
import Experience, {
  Destroyable,
  Updatable,
} from "@modules/webgl/Experience/Experience";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import { MeshEntity } from "./types/mesh-entity";
import type { MapAsUniforms, TypedShaderMaterial } from "./types/uniforms";
import vertexShader from "@shaders/blender-grid/vertex.glsl";
import fragmentShader from "@shaders/blender-grid/fragment.glsl";

type BlenderGridUniforms = MapAsUniforms<{
  uSmallCellSize: number;
  uBigCellSize: number;
  uColorSmall: THREE.Color;
  uColorBig: THREE.Color;
  uSmallFadeNear: number;
  uSmallFadeFar: number;
  uFadeDistance: number;
  uCameraForward: THREE.Vector3;
}>;

type BlenderGridState = {
  visible: boolean;
  colorSmall: string;
  colorBig: string;
};

class BlenderGrid extends MeshEntity implements Updatable, Destroyable {
  public static readonly CONFIG = {
    guiKey: "blender-grid-gui-state",
    /** Long enough that the shader's own ground-plane fade hides the plane's edges. */
    planeSize: 10_000,
    smallCellSize: 1,
    /** 10x the small cell, matching Blender's own level-to-level step ratio. */
    bigCellSize: 10,
    /**
     * World-unit distance window over which the small grid fades out, so it doesn't alias into
     * noise once its cells are smaller than a pixel. Fixed in world units (not zoom-relative like
     * `fadeDistanceMultiplier`) because the small grid's own cell size is fixed too.
     */
    smallFadeNear: 15,
    smallFadeFar: 40,
    /** Same zoom-relative trick as BlenderAxes: a fixed world-unit fade distance would sit past
     * the vanishing point at this scene's close default zoom and never be visible. */
    fadeDistanceMultiplier: 15,
  } as const;

  private readonly experience: Experience | null;

  protected geometry: THREE.PlaneGeometry;
  protected material: TypedShaderMaterial<BlenderGridUniforms>;
  protected mesh: THREE.Mesh;
  protected guiRegistry: GUIStateRegistry<BlenderGridState> | null = null;

  protected readonly DEBUG_DEFAULTS: BlenderGridState = {
    visible: false,
    colorSmall: "#444444",
    colorBig: "#888888",
  };

  private get scene() {
    return this.experience!.scene;
  }

  private get debug() {
    return this.experience!.debug;
  }

  private get camera() {
    return this.experience!.camera;
  }

  constructor() {
    super();

    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.setGeometry();
    this.setMaterial();
    this.setMesh();

    this.scene.add(this.mesh);

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }

    console.log("BlenderGrid");
  }

  protected setGeometry(): void {
    const { planeSize } = BlenderGrid.CONFIG;

    this.geometry = new THREE.PlaneGeometry(planeSize, planeSize);
  }

  /**
   * Parses a hex color without Three's sRGB-to-linear working-space conversion, same reasoning
   * as `BlenderAxes.toDisplayColor`: this raw `ShaderMaterial` writes `gl_FragColor` directly
   * with no output-colorspace encode step, so the uniform needs to already hold a display-space
   * value for the hex to render as picked.
   */
  private static toDisplayColor(hex: string): THREE.Color {
    return new THREE.Color().setStyle(hex, THREE.NoColorSpace);
  }

  protected setMaterial(): void {
    const { smallCellSize, bigCellSize, smallFadeNear, smallFadeFar } =
      BlenderGrid.CONFIG;
    const { colorSmall, colorBig } = this.DEBUG_DEFAULTS;

    const uniforms: BlenderGridUniforms = {
      uSmallCellSize: { value: smallCellSize },
      uBigCellSize: { value: bigCellSize },
      uColorSmall: { value: BlenderGrid.toDisplayColor(colorSmall) },
      uColorBig: { value: BlenderGrid.toDisplayColor(colorBig) },
      uSmallFadeNear: { value: smallFadeNear },
      uSmallFadeFar: { value: smallFadeFar },
      uFadeDistance: { value: 0 },
      uCameraForward: { value: new THREE.Vector3() },
    };

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }) as TypedShaderMaterial<BlenderGridUniforms>;
  }

  protected setMesh(): void {
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.rotation.x = THREE.MathUtils.degToRad(-90);
    mesh.visible = this.DEBUG_DEFAULTS.visible;

    this.mesh = mesh;
  }

  public setPosition(position: THREE.Vector3): void {
    this.mesh.position.copy(position);
  }

  public update(): void {
    const { fadeDistanceMultiplier } = BlenderGrid.CONFIG;

    this.camera.instance.getWorldDirection(
      this.material.uniforms.uCameraForward.value,
    );
    this.material.uniforms.uFadeDistance.value =
      this.camera.controls.getDistance() * fadeDistanceMultiplier;
  }

  protected addDebugFolders(): void {
    const { guiKey } = BlenderGrid.CONFIG;
    const registry = new GUIStateRegistry<BlenderGridState>(
      guiKey,
      this.DEBUG_DEFAULTS,
    );
    this.guiRegistry = registry;

    const { state } = registry;
    const { gui } = this.debug;

    const gridFolder = gui.addFolder("Blender Grid");

    gridFolder.add(state, "visible").name("Visible");
    registry.bind("visible", (v) => {
      this.mesh.visible = v;
    });

    gridFolder.addColor(state, "colorSmall").name("Small Color");
    registry.bind("colorSmall", (v) => {
      this.material.uniforms.uColorSmall.value = BlenderGrid.toDisplayColor(v);
    });

    gridFolder.addColor(state, "colorBig").name("Big Color");
    registry.bind("colorBig", (v) => {
      this.material.uniforms.uColorBig.value = BlenderGrid.toDisplayColor(v);
    });
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.scene.remove(this.mesh);
    this.guiRegistry?.dispose();
  }
}

export default BlenderGrid;
