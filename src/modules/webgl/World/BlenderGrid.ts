import * as THREE from "three";
import Experience, { Destroyable } from "@modules/webgl/Experience/Experience";
import GUIStateRegistry from "@/utils/classes/gui-state-registry";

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
  } as const;

  private readonly experience: Experience | null;
  private smallGrid: THREE.GridHelper;
  private bigGrid: THREE.GridHelper;
  private guiRegistry: GUIStateRegistry<BlenderGridState> | null = null;

  private readonly DEBUG_DEFAULTS: BlenderGridState = {
    visible: false,
    colorSmall: "#5a5a5a",
    colorBig: "#9a9a9a",
  };

  private get scene() {
    return this.experience!.scene;
  }

  private get debug() {
    return this.experience!.debug;
  }

  constructor() {
    this.experience = Experience.instance;
    if (!this.experience) throw new Error("Experience instance not found");

    this.setGrids();

    this.scene.add(this.smallGrid, this.bigGrid);

    if (this.debug?.isActive) {
      this.addDebugFolders();
    }

    console.log("BlenderGrid");
  }

  private setGrids(): void {
    const { size, smallCellSize, bigCellSize } = BlenderGrid.CONFIG;
    const { visible, colorSmall, colorBig } = this.DEBUG_DEFAULTS;

    const smallGrid = new THREE.GridHelper(
      size,
      size / smallCellSize,
      colorSmall,
      colorSmall,
    );
    const bigGrid = new THREE.GridHelper(
      size,
      size / bigCellSize,
      colorBig,
      colorBig,
    );

    smallGrid.visible = visible;
    bigGrid.visible = visible;

    this.smallGrid = smallGrid;
    this.bigGrid = bigGrid;
  }

  public setPosition(position: THREE.Vector3): void {
    this.smallGrid.position.copy(position);
    this.bigGrid.position.copy(position);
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

  public destroy(): void {
    this.smallGrid.geometry.dispose();
    (this.smallGrid.material as THREE.Material).dispose();
    this.bigGrid.geometry.dispose();
    (this.bigGrid.material as THREE.Material).dispose();
    this.scene.remove(this.smallGrid, this.bigGrid);
    this.guiRegistry?.dispose();
  }
}

export default BlenderGrid;
