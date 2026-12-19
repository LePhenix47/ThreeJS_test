import * as THREE from "three";
import Experience, {
  Destroyable,
  Updatable,
} from "@modules/webgl/Experience/Experience";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import type { MapAsUniforms, TypedShaderMaterial } from "./types/uniforms";
import type { SideViewAxis } from "./types/view-axis";
import vertexShader from "@shaders/blender-axes/vertex.glsl";
import fragmentShader from "@shaders/blender-axes/fragment.glsl";

type BlenderAxesUniforms = MapAsUniforms<{
  uFadeDistance: number;
  uCameraForward: THREE.Vector3;
  uIsSideView: boolean;
}>;

type BlenderAxesState = {
  visible: boolean;
  colorX: string;
  colorY: string;
  colorZ: string;
};

/** Index of each axis line's first vertex in the geometry's position/color buffers. */
enum AxisVertexOffset {
  x = 0,
  z = 2,
  y = 4,
}

class BlenderAxes implements Updatable, Destroyable {
  public static readonly CONFIG = {
    guiKey: "blender-axes-gui-state",
    /** Long enough that the shader's own distance fade (toward the camera far clip) hides the endpoints. */
    lineLength: 10_000,
    /**
     * Blender's grid auto-rescales to the camera's zoom (a hierarchy of levels), so its distance
     * fade always sits at a consistent fraction of the current view. A fixed-world-unit fade
     * distance wouldn't: at this scene's default zoom (camera a couple of units from target) it'd
     * sit far past the vanishing point and never be visible. Scaling it by the camera's current
     * orbit distance instead keeps the fade zone proportional at any zoom level.
     */
    fadeDistanceMultiplier: 15,
  } as const;

  private readonly experience: Experience | null;
  private geometry: THREE.BufferGeometry;
  private material: TypedShaderMaterial<BlenderAxesUniforms>;
  private lines: THREE.LineSegments;
  private guiRegistry: GUIStateRegistry<BlenderAxesState> | null = null;

  private readonly DEBUG_DEFAULTS: BlenderAxesState = {
    visible: true,
    colorX: "#ff3653",
    colorY: "#7ec211",
    colorZ: "#2c8fff",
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

  private static buildColorAttributeArray(
    colorX: string,
    colorZ: string,
    colorY: string,
  ): Float32Array {
    const { r: rx, g: gx, b: bx } = BlenderAxes.toDisplayColor(colorX);
    const { r: rz, g: gz, b: bz } = BlenderAxes.toDisplayColor(colorZ);
    const { r: ry, g: gy, b: by } = BlenderAxes.toDisplayColor(colorY);

    // prettier-ignore
    return new Float32Array([
      rx, gx, bx, rx, gx, bx,
      rz, gz, bz, rz, gz, bz,
      ry, gy, by, ry, gy, by,
    ]);
  }

  /**
   * Parses a hex color without Three's sRGB-to-linear working-space conversion. The shader
   * writes `vColor` straight to `gl_FragColor` with no lighting math and no output-colorspace
   * encode step (unlike built-in materials, a raw `ShaderMaterial` doesn't get one for free), so
   * the buffer needs to already hold display-space values for the hex to render as picked.
   */
  private static toDisplayColor(hex: string): THREE.Color {
    return new THREE.Color().setStyle(hex, THREE.NoColorSpace);
  }

  constructor() {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.setGeometry();
    this.setMaterial();
    this.setLines();

    this.scene.add(this.lines);

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }

    console.log("BlenderAxes");
  }

  private setGeometry(): void {
    const { lineLength } = BlenderAxes.CONFIG;
    const { colorX, colorY, colorZ } = this.DEBUG_DEFAULTS;

    // prettier-ignore
    const positions = new Float32Array([
      -lineLength, 0, 0, lineLength, 0, 0, // X axis
      0, 0, -lineLength, 0, 0, lineLength, // Z axis
      0, -lineLength, 0, 0, lineLength, 0, // Y axis
    ]);
    const colors = BlenderAxes.buildColorAttributeArray(colorX, colorZ, colorY);
    // prettier-ignore
    const fade = new Float32Array([
      1, 1, // X axis: Blender ground-plane fade
      1, 1, // Z axis: Blender ground-plane fade
      -1, -1, // Y axis: vertical fade (grazing term flipped, see fragment shader)
    ]);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute("fade", new THREE.BufferAttribute(fade, 1));

    this.geometry = geometry;
  }

  private setMaterial(): void {
    const uniforms: BlenderAxesUniforms = {
      uFadeDistance: { value: 0 },
      uCameraForward: { value: new THREE.Vector3() },
      uIsSideView: new THREE.Uniform(false),
    };

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }) as TypedShaderMaterial<BlenderAxesUniforms>;
  }

  private setLines(): void {
    const lines = new THREE.LineSegments(this.geometry, this.material);
    lines.visible = this.DEBUG_DEFAULTS.visible;
    // * Draw after the grid regardless of distance, so the small Y offset from it
    // * doesn't have to survive depth-buffer precision loss far from the camera.
    lines.renderOrder = 1;

    this.lines = lines;
  }

  public setPosition(position: THREE.Vector3): void {
    this.lines.position.copy(position);
  }

  /** Draws only the on-screen floor axis in an ortho side view, all 3 axes otherwise (`null`). */
  public setSideViewAxis(axis: SideViewAxis | null): void {
    this.material.uniforms.uIsSideView.value = axis !== null;

    /*
      ? The draw range picks which slice of the vertex buffer the GPU draws, without touching the
      ? buffer itself: `setDrawRange(start, count)` = draw `count` vertices starting at vertex
      ? `start`. Each line is 2 vertices (see `AxisVertexOffset`), Infinity is three's "no limit".
    */
    if (!axis) {
      this.geometry.setDrawRange(0, Infinity);
      return;
    }

    // ? Ortho side views only keep the floor axis lying on screen, like Blender.
    const lineOffset: AxisVertexOffset =
      axis === "x" ? AxisVertexOffset.z : AxisVertexOffset.x;

    this.geometry.setDrawRange(lineOffset, 2);
  }

  public update(): void {
    const { fadeDistanceMultiplier } = BlenderAxes.CONFIG;

    this.camera.instance.getWorldDirection(
      this.material.uniforms.uCameraForward.value,
    );
    this.material.uniforms.uFadeDistance.value =
      this.camera.controls.getDistance() * fadeDistanceMultiplier;
  }

  private addDebugFolders(): void {
    const { guiKey } = BlenderAxes.CONFIG;
    const registry = new GUIStateRegistry<BlenderAxesState>(
      guiKey,
      this.DEBUG_DEFAULTS,
    );
    this.guiRegistry = registry;

    const { state } = registry;
    const { gui } = this.debug;

    const axesFolder = gui.addFolder("Blender Axes");

    axesFolder.add(state, "visible").name("Visible");
    registry.bind("visible", (v) => {
      this.lines.visible = v;
    });

    axesFolder.addColor(state, "colorX").name("X Color");
    registry.bind("colorX", (v) => {
      this.updateAxisColor(AxisVertexOffset.x, v);
    });

    axesFolder.addColor(state, "colorY").name("Y Color");
    registry.bind("colorY", (v) => {
      this.updateAxisColor(AxisVertexOffset.y, v);
    });

    axesFolder.addColor(state, "colorZ").name("Z Color");
    registry.bind("colorZ", (v) => {
      this.updateAxisColor(AxisVertexOffset.z, v);
    });
  }

  private updateAxisColor(vertexOffset: AxisVertexOffset, hex: string): void {
    const { r, g, b } = BlenderAxes.toDisplayColor(hex);
    const colorAttribute = this.geometry.attributes
      .color as THREE.BufferAttribute;

    colorAttribute.setXYZ(vertexOffset, r, g, b);
    colorAttribute.setXYZ(vertexOffset + 1, r, g, b);
    colorAttribute.needsUpdate = true;
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.scene.remove(this.lines);
    this.guiRegistry?.dispose();
  }
}

export default BlenderAxes;
