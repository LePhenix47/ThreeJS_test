import { useEffect, useState } from "react";

import type * as THREE from "three";
import type { BlenderControls as BlenderControlsImpl } from "three-blender-controls";
import { BlenderControls } from "three-blender-controls/r3f";
import { button, useControls } from "leva";

import { WebStorage } from "@lephenix47/webstorage-utility";
import Debounce from "@/utils/classes/debounce";

type Vector3Tuple = readonly [number, number, number];

type PersistentBlenderControlsProps = {
  /** Where "Reset camera" puts the camera. */
  resetPosition: Vector3Tuple;
  /** What "Reset camera" makes it orbit around. */
  resetTarget?: Vector3Tuple;
};

type CameraState = {
  position: THREE.Vector3Like;
  target: THREE.Vector3Like;
};

const CAMERA_STATE_KEY = "three-camera-state";
const SAVE_DELAY = 150;

/**
 * The lib's `BlenderControls` (as the default controls) that saves the camera position and target,
 * restores them on load, and adds a "Reset camera" button to the debug panel.
 */
function PersistentBlenderControls({
  resetPosition,
  resetTarget = [0, 0, 0],
}: PersistentBlenderControlsProps) {
  // ? State, not a ref: the instance only exists after the lib component's effect, this re-renders once it does.
  const [controls, setControls] = useState<BlenderControlsImpl | null>(null);

  useControls("Camera", {
    "Reset camera": button(() => {
      if (!controls) return;

      const { camera, target, worldUp } = controls;
      camera.position.set(...resetPosition);
      // ? Orbiting over the top turns `up` with the camera, left as is the reset view comes out rolled.
      camera.up.copy(worldUp);
      target.set(...resetTarget);
      // ? Fires `change`, so the reset view gets saved too.
      controls.update();
    }),
  }, [controls]);

  useEffect(() => {
    if (!controls) return;

    const savedState = WebStorage.getKey<CameraState | null>(CAMERA_STATE_KEY, true);
    if (savedState) {
      const { position, target } = savedState;
      controls.camera.position.copy(position);
      controls.target.copy(target);
      controls.update();
    }

    const debounce = new Debounce();

    const saveCameraState = (): void => {
      debounce.call(() => {
        const { x: px, y: py, z: pz } = controls.camera.position;
        const { x: tx, y: ty, z: tz } = controls.target;

        const data: CameraState = {
          position: { x: px, y: py, z: pz },
          target: { x: tx, y: ty, z: tz },
        };

        WebStorage.setKey(CAMERA_STATE_KEY, data, true);
      }, SAVE_DELAY);
    };

    controls.addEventListener("change", saveCameraState);

    return () => {
      debounce.cancel();
      controls.removeEventListener("change", saveCameraState);
    };
  }, [controls]);

  return <BlenderControls ref={setControls} makeDefault />;
}

export default PersistentBlenderControls;
