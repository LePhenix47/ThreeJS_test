import { useEffect } from "react";

import { Canvas } from "@react-three/fiber";
import { OrbitControls, useProgress } from "@react-three/drei";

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

function ThreeScene({ className = "" }: ThreeSceneProps) {
  // ? drei's loading tracker, it follows three's default LoadingManager used by every R3F loader.
  const { active, progress } = useProgress();
  const { setLoading, setProgress } = useLoadingActions();

  // ? Mirrors the loading state into the store, so <LoadingSpinner /> outside the canvas sees it.
  useEffect(() => {
    setLoading(active);
    setProgress(progress);
  }, [active, progress, setLoading, setProgress]);

  return (
    <Canvas className={`three-scene ${className}`} camera={CAMERA_CONFIG}>
      <OrbitControls makeDefault />

      <ambientLight intensity={0.5} />
      <directionalLight position={[1, 2, 3]} intensity={1.5} />

      <mesh>
        <boxGeometry />
        <meshStandardMaterial color="mediumpurple" />
      </mesh>
    </Canvas>
  );
}

export default ThreeScene;
