import { useEffect, useRef, useState } from "react";

import { Canvas } from "@react-three/fiber";
import { useProgress } from "@react-three/drei";
import { Leva } from "leva";
import { ErrorBoundary } from "react-error-boundary";
import "three-blender-controls/blender-controls.css";

import FrameLoopWatchdog from "@/components/r3f/FrameLoopWatchdog/FrameLoopWatchdog";
import SceneErrorFallback from "@/components/SceneErrorFallback/SceneErrorFallback";
import { useLoadingActions } from "@/stores/useLoadingStore";

import "./ThreeScene.scss";
import Experience from "../r3f/Experience";

import * as THREE from "three";

type ThreeSceneProps = {
  className?: string;
};

// ? Same switch as the vanilla templates: the debug panel only shows with ?debug=true.
const IS_DEBUG: boolean =
  new URLSearchParams(location.search).get("debug") === "true";

export const CAMERA_CONFIG = {
  fov: 45,
  near: 0.1,
  far: 200,
  position: [3, 2, 6],
} as const;

function ThreeScene({ className = "" }: ThreeSceneProps) {
  // ? drei's loading tracker, it follows three's default LoadingManager used by every R3F loader.
  const { active, progress } = useProgress();
  const { setLoading, setProgress } = useLoadingActions();

  const canvasWrapperRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasWrapperRef.current;
    if (!canvas) return;
    console.log(canvas.parentElement, canvas.closest(".three-scene"));
  }, []);

  // ? Mirrors the loading state into the store, so <LoadingSpinner /> outside the canvas sees it.
  useEffect(() => {
    setLoading(active);
    setProgress(progress);
  }, [active, progress, setLoading, setProgress]);

  return (
    <>
      {/* ? Outside <Canvas>: the panel is DOM, only three objects go inside. */}
      <Leva hidden={!IS_DEBUG} />

      <ErrorBoundary FallbackComponent={SceneErrorFallback}>
        <Canvas
          ref={canvasWrapperRef}
          dpr={[1, 2]}
          className={`three-scene ${className}`}
          camera={CAMERA_CONFIG}
          gl={{
            toneMapping: THREE.ACESFilmicToneMapping,
            outputColorSpace: THREE.SRGBColorSpace,
          }}
        >
          <FrameLoopWatchdog />
          <Experience />
        </Canvas>
      </ErrorBoundary>
    </>
  );
}

export default ThreeScene;
