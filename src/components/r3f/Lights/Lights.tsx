import { useRef } from "react";

import * as THREE from "three";
import { useHelper } from "@react-three/drei";
import { useControls } from "leva";

import { usePersistentSchema } from "@/hooks/usePersistentSchema";

const HELPER_SIZE = 0.5;
const GUI_STORAGE_KEY = "lights-gui-state";

// ? Its own component: `useHelper` uses R3F hooks, which only work inside <Canvas>.
function Lights() {
  const directionalLightRef = useRef<THREE.DirectionalLight>(null!);

  const guiSchema = usePersistentSchema(GUI_STORAGE_KEY, {
    showHelper: { value: true, label: "Helper" },
    ambientIntensity: { value: 0.5, min: 0, max: 3, step: 0.01, label: "Ambient" },
    directionalIntensity: { value: 1.5, min: 0, max: 5, step: 0.01, label: "Directional" },
    directionalPosition: { value: [1, 2, 3], step: 0.1, label: "Position" },
  });

  // ? Each change re-renders this component with the new values.
  const { showHelper, ambientIntensity, directionalIntensity, directionalPosition } =
    useControls("Lights", guiSchema);

  // ? `false` instead of the ref removes the helper.
  useHelper(showHelper && directionalLightRef, THREE.DirectionalLightHelper, HELPER_SIZE);

  return (
    <>
      <ambientLight intensity={ambientIntensity} />
      <directionalLight
        ref={directionalLightRef}
        position={directionalPosition}
        intensity={directionalIntensity}
      />
    </>
  );
}

export default Lights;
