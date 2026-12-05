import { useCallback, useEffect, useRef, useState } from "react";

import * as THREE from "three";

import { useLoadingStore } from "@/stores/useLoadingStore";

import "./ThreeScene.scss";
import Experience from "@modules/webgl/Experience/Experience";

import textures from "@modules/webgl/Experience/sources/textures";
import models from "@modules/webgl/Experience/sources/models";
import Label from "@components/Label/Label";
import type { LabelHandle } from "@components/Label/Label";
import NameTagLabel from "@components/NameTagLabel/NameTagLabel";
import type { NameTagLabelHandle } from "@components/NameTagLabel/NameTagLabel";

type LabelData = {
  id: string;
  position: THREE.Vector3;
  text: string;
};

// TODO: real positions/text once the labeled points on DamagedHelmet are known
const labels: LabelData[] = [
  { id: "visor", position: new THREE.Vector3(1.55, 0.3, -0.6), text: "Visor" },
  {
    id: "cooling",
    position: new THREE.Vector3(0.5, 0.8, -1.6),
    text: "Cooling system",
  },
  { id: "light", position: new THREE.Vector3(1.55, 0.6, 1.2), text: "Light" },
];

// TODO: real owner name once that's known
const helmetOwnerName = "Damaged helmet";

type ThreeSceneProps = {
  className?: string;
};

function ThreeScene({ className = "" }: ThreeSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelHandles = useRef(new Map<string, LabelHandle>());
  const nameTagLabelHandle = useRef<NameTagLabelHandle>(null);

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

    for (const { id, position } of labels) {
      const handle = labelHandles.current.get(id);
      if (!handle) continue;

      experience.labelManager.register(id, position, handle);
    }

    const nameTagElement: HTMLElement | null =
      nameTagLabelHandle.current?.getElement() ?? null;
    if (nameTagElement) {
      experience.world.nameTag.attachLabel(nameTagElement);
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

      {labels.map(({ id, text }, i: number) => (
        <Label
          key={id}
          ref={(handle) => {
            if (!handle) return;

            const labelHandle: Map<string, LabelHandle> = labelHandles.current;

            labelHandle.set(id, handle);
            return () => {
              labelHandle.delete(id);
            };
          }}
          nthLabel={i + 1}
        >
          {text}
        </Label>
      ))}

      <NameTagLabel ref={nameTagLabelHandle}>{helmetOwnerName}</NameTagLabel>
    </>
  );
}

export default ThreeScene;
