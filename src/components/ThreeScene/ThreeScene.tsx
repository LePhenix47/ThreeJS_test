import { useEffect, useState } from "react";

import { Canvas } from "@react-three/fiber";
import { useProgress } from "@react-three/drei";
import { Leva } from "leva";
import { ViewGizmo } from "three-blender-controls/r3f";
import "three-blender-controls/blender-controls.css";

import Helpers from "@/components/r3f/Helpers/Helpers";
import Lights from "@/components/r3f/Lights/Lights";
import PersistentBlenderControls from "@/components/r3f/PersistentBlenderControls/PersistentBlenderControls";
import { useLoadingActions } from "@/stores/useLoadingStore";

import "./ThreeScene.scss";

type ThreeSceneProps = {
  className?: string;
};

const CAMERA_CONFIG = {
  fov: 45,
  near: 0.1,
  far: 200,
  position: [3, 2, 6],
} as const;

// ? Same switch as the vanilla templates: the debug panel only shows with ?debug=true.
const IS_DEBUG: boolean =
  new URLSearchParams(location.search).get("debug") === "true";

function ThreeScene({ className = "" }: ThreeSceneProps) {
  const [hasActiveSphere, setHasActiveSphere] = useState(false);

  // ? drei's loading tracker, it follows three's default LoadingManager used by every R3F loader.
  const { active, progress } = useProgress();
  const { setLoading, setProgress } = useLoadingActions();

  // ? Mirrors the loading state into the store, so <LoadingSpinner /> outside the canvas sees it.
  useEffect(() => {
    setLoading(active);
    setProgress(progress);
  }, [active, progress, setLoading, setProgress]);

  return (
    <>
      {/* ? Outside <Canvas>: the panel is DOM, only three objects go inside. */}
      <Leva hidden={!IS_DEBUG} />

      <Canvas className={`three-scene ${className}`} camera={CAMERA_CONFIG}>
        <PersistentBlenderControls resetPosition={CAMERA_CONFIG.position} />
        <Helpers />
        <ViewGizmo />

        <Lights />

        <group>
          <mesh>
            <boxGeometry />
            <meshStandardMaterial color="mediumpurple" />
          </mesh>

          <mesh
            position={[1, 1, 1]}
            onPointerEnter={(e) => {
              setHasActiveSphere(true);
            }}
            // onPointerUp={(e) => {
            //   setHasActiveSphere(false);
            // }}
            onPointerLeave={(e) => {
              setHasActiveSphere(false);
            }}
            onPointerCancel={(e) => {
              setHasActiveSphere(false);
            }}
          >
            <sphereGeometry />
            <meshStandardMaterial color={hasActiveSphere ? "blue" : "red"} />
          </mesh>
        </group>
      </Canvas>
    </>
  );
}

export default ThreeScene;
