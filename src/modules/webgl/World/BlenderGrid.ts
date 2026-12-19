import * as THREE from "three";
import Experience, { Destroyable } from "@modules/webgl/Experience/Experience";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";
import type { SideViewAxis } from "./types/view-axis";

type BlenderGridState = {
  visible: boolean;
  colorSmall: string;
  colorBig: string;
};

/**
 * Two overlaid `THREE.GridHelper`s (fine cells + coarse cells, Blender's own level-to-level step
 * ratio) instead of a custom shader: `GridHelper` already draws with `LineBasicMaterial`, which
 * gets working distance fog for free, matching the Fog panel exactly instead of reimplementing a
 * separate zoom-relative fade.
 */
class BlenderGrid implements Destroyable {
  public static readonly CONFIG = {
    guiKey: "blender-grid-gui-state",
    size: 1_000,
    smallCellSize: 1,
    /** 10x the small cell, matching Blender's own level-to-level step ratio. */
    bigCellSize: 10,
    // ? Like Blender, ortho side views stand the grid up to face the camera, tilted around the
    // ? floor axis that stays on screen.
    sideViewTiltDeg: 90,
  } as const;

  private readonly experience: Experience | null;
  private smallGrid: THREE.GridHelper;
  private bigGrid: THREE.GridHelper;
  private guiRegistry: GUIStateRegistry<BlenderGridState> | null = null;

  private readonly DEBUG_DEFAULTS: BlenderGridState = {
    visible: true,
    colorSmall: "#5a5a5a",
    colorBig: "#9a9a9a",
  };

  private get scene() {
    return this.experience!.scene;
  }

  private get debug() {
    return this.experience!.debug;
  }

  private static setGridColor(grid: THREE.GridHelper, hex: string): void {
    const { r, g, b } = new THREE.Color(hex);
    const colorAttribute = grid.geometry.attributes
      .color as THREE.BufferAttribute;

    for (let i = 0; i < colorAttribute.count; i++) {
      colorAttribute.setXYZ(i, r, g, b);
    }
    colorAttribute.needsUpdate = true;
  }

  constructor() {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.setSmallGrid();
    this.setBigGrid();

    this.scene.add(this.smallGrid, this.bigGrid);

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }

    console.log("BlenderGrid");
  }

  private setBigGrid(): void {
    const { size, bigCellSize } = BlenderGrid.CONFIG;
    const { visible, colorBig } = this.DEBUG_DEFAULTS;

    const bigSubdivisions: number = size / bigCellSize;

    const bigGrid = new THREE.GridHelper(
      size,
      bigSubdivisions,
      colorBig,
      colorBig,
    );

    bigGrid.visible = visible;
    bigGrid.renderOrder = 0.5; // * useful to avoid the small grid hiding the big grid

    this.bigGrid = bigGrid;
  }

  private setSmallGrid(): void {
    const { size, smallCellSize } = BlenderGrid.CONFIG;
    const { visible, colorSmall } = this.DEBUG_DEFAULTS;

    const smallSubdivisions: number = size / smallCellSize;

    const smallGrid = new THREE.GridHelper(
      size,
      smallSubdivisions,
      colorSmall,
      colorSmall,
    );

    smallGrid.visible = visible;

    this.smallGrid = smallGrid;
  }

  public setPosition(position: THREE.Vector3): void {
    this.smallGrid.position.copy(position);
    this.bigGrid.position.copy(position);
  }

  /** Stands the grid up to face the camera in an ortho side view, lays it flat otherwise (`null`). */
  public setSideViewAxis(axis: SideViewAxis | null): void {
    const tilt: number = THREE.MathUtils.degToRad(BlenderGrid.CONFIG.sideViewTiltDeg);
    // ? Looking along z tilts around x, looking along x tilts around z.
    const tiltX: number = axis === "z" ? tilt : 0;
    const tiltZ: number = axis === "x" ? tilt : 0;

    this.smallGrid.rotation.set(tiltX, 0, tiltZ);
    this.bigGrid.rotation.set(tiltX, 0, tiltZ);
  }

  private addDebugFolders(): void {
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
      this.smallGrid.visible = v;
      this.bigGrid.visible = v;
    });

    gridFolder.addColor(state, "colorSmall").name("Small Color");
    registry.bind("colorSmall", (v) => {
      BlenderGrid.setGridColor(this.smallGrid, v);
    });

    gridFolder.addColor(state, "colorBig").name("Big Color");
    registry.bind("colorBig", (v) => {
      BlenderGrid.setGridColor(this.bigGrid, v);
    });
  }

  private destroySmallGrid(): void {
    this.smallGrid.geometry.dispose();
    this.smallGrid.material.dispose();
  }

  private destroyBigGrid(): void {
    this.bigGrid.geometry.dispose();
    this.bigGrid.material.dispose();
  }

  public destroy(): void {
    this.destroyBigGrid();
    this.destroySmallGrid();

    this.scene.remove(this.smallGrid, this.bigGrid);
    this.guiRegistry?.dispose();
  }
}

export default BlenderGrid;
