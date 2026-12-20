import { useCallback, useEffect, useRef, useState } from "react";

import * as THREE from "three";

import { useLoadingStore } from "@/stores/useLoadingStore";

import "@lib/blender-controls/blender-controls.css";
import "./ThreeScene.scss";
import Experience from "@modules/webgl/Experience/Experience";

import ControlsPanel from "@components/ControlsPanel/ControlsPanel";
import type { CursorImages } from "@components/ControlsPanel/ControlsPanel";
import Cursor from "@components/Cursor/Cursor";
import type { CursorHandle } from "@components/Cursor/Cursor";
import ViewGizmo from "@components/ViewGizmo/ViewGizmo";
import type { ViewGizmoHandle } from "@components/ViewGizmo/ViewGizmo";
import textures from "@modules/webgl/Experience/sources/textures";
import models from "@modules/webgl/Experience/sources/models";
import type { AxisViewName, BlenderControls } from "@lib/blender-controls";

type ThreeSceneProps = {
  className?: string;
};

function ThreeScene({ className = "" }: ThreeSceneProps) {
  // ? State, not only the ref, so the panel renders once the controls exist.
  const [controls, setControls] = useState<BlenderControls | null>(null);
  // ? Lives here because the panel edits it and the cursor shows it.
  const [cursorImages, setCursorImages] = useState<CursorImages>({});
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorHandleRef = useRef<CursorHandle>(null);
  const viewGizmoHandleRef = useRef<ViewGizmoHandle>(null);
  const experienceRef = useRef<Experience | null>(null);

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

    experienceRef.current = experience;
    const { controls } = experience.camera;
    setControls(controls);

    const cursorHandle = cursorHandleRef.current;
    if (cursorHandle) {
      controls.attachCursor(cursorHandle);
    }

    const viewGizmoHandle = viewGizmoHandleRef.current;
    if (viewGizmoHandle) {
      controls.attachViewGizmo(viewGizmoHandle);
    }

    return () => {
      experience.destroy();
      experienceRef.current = null;
      setControls(null);
    };
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;

    return setupThreeScene(canvasRef.current) || undefined;
  }, [setupThreeScene]);

  function handleViewSelect(view: AxisViewName): void {
    experienceRef.current?.camera.controls.snapToView(view);
  }

  return (
    <>
      <canvas ref={canvasRef} className={`three-scene ${className}`}></canvas>
      <Cursor ref={cursorHandleRef} src={cursorImages} />
      <ViewGizmo ref={viewGizmoHandleRef} onSelect={handleViewSelect} />
      {controls && (
        <ControlsPanel
          controls={controls}
          cursorImages={cursorImages}
          onCursorImagesChange={setCursorImages}
        />
      )}
    </>
  );
}

export default ThreeScene;
