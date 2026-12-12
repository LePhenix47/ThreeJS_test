import { useCallback, useEffect, useRef } from "react";

import * as THREE from "three";

import { useLoadingStore } from "@/stores/useLoadingStore";

import "./ThreeScene.scss";
import Experience from "@modules/webgl/Experience/Experience";

import Cursor from "@components/Cursor/Cursor";
import type { CursorHandle } from "@components/Cursor/Cursor";
import textures from "@modules/webgl/Experience/sources/textures";
import models from "@modules/webgl/Experience/sources/models";

type ThreeSceneProps = {
  className?: string;
};

function ThreeScene({ className = "" }: ThreeSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorHandleRef = useRef<CursorHandle>(null);

  function createLoadingManager(): THREE.LoadingManager {
    const { setLoading, setProgress } = useLoadingStore.getState().actions;

    const loadingManager = new THREE.LoadingManager();

    loadingManager.onStart = () => {
      setLoading(true);
      setProgress(0);
    };

    loadingManager.onProgress = (url, loaded, total) => {
      const progress = (loaded / total) * 100;
      setProgress(progress);
    };

    loadingManager.onLoad = () => {
      setLoading(false);
      setProgress(100);
    };

    loadingManager.onError = (url) => {
      console.error("Error loading:", url);
      setLoading(false);
    };

    return loadingManager;
  }

  const setupThreeScene = useCallback((canvas: HTMLCanvasElement) => {
    const loadingManager = createLoadingManager();

    const url = new URL(location.href);
    const hasDebugUrlParamEnabled: boolean =
      url.searchParams.get("debug") === "true"; // ? debug=true

    const experience = new Experience({
      canvas,
      debugMode: hasDebugUrlParamEnabled,
      loadingManager,
      sources: [...textures, ...models],
    });

    const cursorHandle = cursorHandleRef.current;
    if (cursorHandle) {
      experience.camera.controls.attachCursorHandle(cursorHandle);
    }

    return () => {
      experience.destroy();
    };
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;

    return setupThreeScene(canvasRef.current) || undefined;
  }, [setupThreeScene]);

  return (
    <>
      <canvas ref={canvasRef} className={`three-scene ${className}`}></canvas>
      <Cursor ref={cursorHandleRef} />
    </>
  );
}

export default ThreeScene;
