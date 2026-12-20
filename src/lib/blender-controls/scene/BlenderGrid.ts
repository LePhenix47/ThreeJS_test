import * as THREE from "three";

import type { SideViewAxis } from "../types";

export type BlenderGridOptions = Partial<{
  size: number;
  smallCellSize: number;
  bigCellSize: number;
  colorSmall: string;
  colorBig: string;
}>;

/**
 * Blender's floor grid: fine cells under coarse cells (10x, Blender's level-to-level ratio). Two
 * `GridHelper`s instead of a shader, their `LineBasicMaterial` gets the scene's fog for free.
 */
class BlenderGrid extends THREE.Group {
  public static readonly CONFIG = {
    defaults: {
      size: 1_000,
      smallCellSize: 1,
      bigCellSize: 10,
      colorSmall: "#5a5a5a",
      colorBig: "#9a9a9a",
    },
    // ? Ortho side views stand the grid up to face the camera, tilted around the floor axis on screen.
    sideViewTiltDeg: 90,
  } as const;

  private readonly smallGrid: THREE.GridHelper;
  private readonly bigGrid: THREE.GridHelper;

  private static setGridColor(grid: THREE.GridHelper, hex: string): void {
    const { r, g, b } = new THREE.Color(hex);
    const colorAttribute = grid.geometry.attributes.color as THREE.BufferAttribute;

    for (let i = 0; i < colorAttribute.count; i++) {
      colorAttribute.setXYZ(i, r, g, b);
    }
    colorAttribute.needsUpdate = true;
  }

  constructor(options: BlenderGridOptions = {}) {
    super();

    const { size, smallCellSize, bigCellSize, colorSmall, colorBig } = {
      ...BlenderGrid.CONFIG.defaults,
      ...options,
    };

    this.smallGrid = new THREE.GridHelper(size, size / smallCellSize, colorSmall, colorSmall);
    this.bigGrid = new THREE.GridHelper(size, size / bigCellSize, colorBig, colorBig);
    // * Keeps the small grid from hiding the big one
    this.bigGrid.renderOrder = 0.5;

    this.add(this.smallGrid, this.bigGrid);
  }

  /** Recolors the fine grid. */
  public setSmallColor(hex: string): void {
    BlenderGrid.setGridColor(this.smallGrid, hex);
  }

  /** Recolors the coarse grid. */
  public setBigColor(hex: string): void {
    BlenderGrid.setGridColor(this.bigGrid, hex);
  }

  /** Stands the grid up to face the camera in an ortho side view, lays it flat otherwise (`null`). */
  public setSideViewAxis(axis: SideViewAxis | null): void {
    const tilt: number = THREE.MathUtils.degToRad(BlenderGrid.CONFIG.sideViewTiltDeg);
    // ? Looking along z tilts around x, looking along x tilts around z.
    const tiltX: number = axis === "z" ? tilt : 0;
    const tiltZ: number = axis === "x" ? tilt : 0;

    this.rotation.set(tiltX, 0, tiltZ);
  }

  public dispose(): void {
    for (const grid of [this.smallGrid, this.bigGrid]) {
      grid.geometry.dispose();
      grid.material.dispose();
    }
  }
}

export default BlenderGrid;
