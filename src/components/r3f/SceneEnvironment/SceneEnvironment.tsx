import { useEffect, useState } from "react";

import { folder, useControls } from "leva";
import { BlenderFog, readViewportColorVariable } from "three-blender-controls";
import type { FogFalloff } from "three-blender-controls";
import {
  BlenderViewport,
  type BlenderViewportImpl,
} from "three-blender-controls/r3f";

import { usePersistentSchema } from "@/hooks/usePersistentSchema";
import { useHelpersControls } from "@/hooks/r3f/useHelpersControls";

const GUI_STORAGE_KEY = "environment-gui-state";

const FOG_FALLOFFS = [
  "quadratic",
  "linear",
  "inverseQuadratic",
] satisfies FogFalloff[];
const FOG_START_RANGE = { min: 0, max: 50, step: 0.1 } as const;
const FOG_DEPTH_RANGE = { min: 0.1, max: 100, step: 0.1 } as const;

const { defaults: fogDefaults } = BlenderFog.CONFIG;

/*
  ? The vanilla template's `Environment` and `Helpers` panels in one component: clear color, mist,
  ? grid and axes are all props of the same <BlenderViewport>. Not named `Environment`: drei's
  ? <Environment> is the env map component, it belongs in here once the scene gets one.
*/
function SceneEnvironment() {
  // ? State, not a ref: the viewport only exists after the lib component's effect.
  const [viewport, setViewport] = useState<BlenderViewportImpl | null>(null);

  const guiSchema = usePersistentSchema(GUI_STORAGE_KEY, {
    // ? Same default as the lib's background: the --bc-viewport-color CSS variable.
    environmentColor: {
      value: readViewportColorVariable(),
      label: "Renderer clear color",
    },
    Fog: folder({
      // ? Like Blender's mist, which takes the world color.
      fogMatchesClearColor: { value: true, label: "Match clear color" },
      fogColor: {
        value: readViewportColorVariable(),
        label: "Color",
        // ? Hidden while the fog follows the clear color, leva can't disable an input on the fly.
        render: (get) => !get("Environment.Fog.fogMatchesClearColor"),
      },
      fogStart: {
        value: fogDefaults.start,
        ...FOG_START_RANGE,
        label: "Start",
      },
      fogDepth: {
        value: fogDefaults.depth,
        ...FOG_DEPTH_RANGE,
        label: "Depth",
      },
      fogFalloff: {
        value: fogDefaults.falloff,
        options: FOG_FALLOFFS,
        label: "Falloff",
      },
    }),
  });

  const {
    environmentColor,
    fogMatchesClearColor,
    fogColor,
    fogStart,
    fogDepth,
    fogFalloff,
  } = useControls("Environment", guiSchema, { collapsed: true });

  const { gridVisible, axesVisible, viewportProps } = useHelpersControls();

  useEffect(() => {
    if (!viewport) return;

    viewport.grid.visible = gridVisible;
    viewport.axes.visible = axesVisible;
  }, [viewport, gridVisible, axesVisible]);

  return (
    <BlenderViewport
      ref={setViewport}
      {...viewportProps}
      backgroundColor={environmentColor}
      fog={{
        color: fogMatchesClearColor ? environmentColor : fogColor,
        start: fogStart,
        depth: fogDepth,
        falloff: fogFalloff,
      }}
    />
  );
}

export default SceneEnvironment;
