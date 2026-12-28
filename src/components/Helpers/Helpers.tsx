import { useEffect, useState } from "react";

import {
  BlenderAxes,
  BlenderGrid,
  BlenderViewport as BlenderViewportImpl,
} from "three-blender-controls";
import type { GridSideViewLayering } from "three-blender-controls";
import { BlenderViewport } from "three-blender-controls/r3f";
import { folder, useControls } from "leva";

import { usePersistentSchema } from "@/hooks/usePersistentSchema";

const GUI_STORAGE_KEY = "helpers-gui-state";

const SIDE_VIEW_LAYERINGS = ["behind", "onTop", "depthTested"] satisfies GridSideViewLayering[];
const POSITION_RANGE = { min: -5, max: 5, step: 0.01 } as const;
const LIFT_RANGE = { min: 0, max: 0.1, step: 0.001 } as const;

// ? Seeded from the lib's own defaults, so the panel starts on what the viewport draws.
const { defaults: viewportDefaults } = BlenderViewportImpl.CONFIG;
const { defaults: gridDefaults } = BlenderGrid.CONFIG;
const { defaults: axesDefaults } = BlenderAxes.CONFIG;

/** Blender's grid and axes, with the same debug panel as the vanilla template's `Helpers`. */
function Helpers() {
  // ? State, not a ref: the viewport only exists after the lib component's effect.
  const [viewport, setViewport] = useState<BlenderViewportImpl | null>(null);

  const guiSchema = usePersistentSchema(GUI_STORAGE_KEY, {
    // ? Ortho axis views only, grid and axes: behind objects like Blender, over them, or depth tested like a real plane.
    sideViewLayering: {
      value: gridDefaults.sideViewLayering as GridSideViewLayering,
      options: SIDE_VIEW_LAYERINGS,
      label: "Side view layering",
    },
    Position: folder({
      helpersPosition: { value: [0, 0, 0], ...POSITION_RANGE, label: "Position" },
      // ? Y gap above the helpers' position, against z-fighting with a floor sitting there.
      gridLift: { value: viewportDefaults.gridLift, ...LIFT_RANGE, label: "Grid Y shift" },
      axesLift: { value: viewportDefaults.axesLift, ...LIFT_RANGE, label: "Axes Y shift" },
    }),
    Grid: folder({
      gridVisible: { value: true, label: "Visible" },
      gridColorSmall: { value: gridDefaults.colorSmall as string, label: "Small Color" },
      gridColorBig: { value: gridDefaults.colorBig as string, label: "Big Color" },
    }),
    Axes: folder({
      axesVisible: { value: true, label: "Visible" },
      // ? Off draws the axes over every object, on lets objects hide them like Blender. Ortho axis views use the grid's layering.
      axesDepthTest: { value: axesDefaults.depthTest as boolean, label: "Hidden by objects" },
      X: folder({
        axesShowX: { value: axesDefaults.visibleAxes.x as boolean, label: "Visible" },
        axesColorX: { value: axesDefaults.colorX as string, label: "Color" },
      }),
      Y: folder({
        axesShowY: { value: axesDefaults.visibleAxes.y as boolean, label: "Visible" },
        axesColorY: { value: axesDefaults.colorY as string, label: "Color" },
      }),
      Z: folder({
        axesShowZ: { value: axesDefaults.visibleAxes.z as boolean, label: "Visible" },
        axesColorZ: { value: axesDefaults.colorZ as string, label: "Color" },
      }),
    }),
  });

  const {
    sideViewLayering,
    helpersPosition,
    gridLift,
    axesLift,
    gridVisible,
    gridColorSmall,
    gridColorBig,
    axesVisible,
    axesDepthTest,
    axesShowX,
    axesColorX,
    axesShowY,
    axesColorY,
    axesShowZ,
    axesColorZ,
  } = useControls("Helpers", guiSchema, { collapsed: true });

  // ? Not viewport options: whole grid and whole axes visibility live on the objects themselves.
  useEffect(() => {
    if (!viewport) return;

    viewport.grid.visible = gridVisible;
    viewport.axes.visible = axesVisible;
  }, [viewport, gridVisible, axesVisible]);

  return (
    <BlenderViewport
      ref={setViewport}
      position={helpersPosition}
      gridLift={gridLift}
      axesLift={axesLift}
      grid={{ colorSmall: gridColorSmall, colorBig: gridColorBig, sideViewLayering }}
      axes={{
        colorX: axesColorX,
        colorY: axesColorY,
        colorZ: axesColorZ,
        depthTest: axesDepthTest,
        visibleAxes: { x: axesShowX, y: axesShowY, z: axesShowZ },
      }}
    />
  );
}

export default Helpers;
