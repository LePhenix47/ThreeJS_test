import { useEffect, useRef, type ComponentRef } from "react";

import type * as THREE from "three";
import { OrbitControls } from "@react-three/drei";
import { button, useControls } from "leva";

import { WebStorage } from "@lephenix47/webstorage-utility";
import Debounce from "@/utils/classes/debounce";

type Vector3Tuple = readonly [number, number, number];

type PersistentOrbitControlsProps = {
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
 * drei's `OrbitControls` (as the default controls) that saves the camera position and target,
 * restores them on load, and adds a "Reset camera" button to the debug panel.
 */
function PersistentOrbitControls({
  resetPosition,
  resetTarget = [0, 0, 0],
}: PersistentOrbitControlsProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);

  useControls("Camera", {
    "Reset camera": button(() => {
      const controls = controlsRef.current;
      if (!controls) return;

      controls.object.position.set(...resetPosition);
      controls.target.set(...resetTarget);
      // ? Fires `change`, so the reset view gets saved too.
      controls.update();
    }),
  });

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const savedState = WebStorage.getKey<CameraState | null>(
      CAMERA_STATE_KEY,
      true,
    );
    if (savedState) {
      const { position, target } = savedState;
      controls.object.position.copy(position);
      controls.target.copy(target);
      controls.update();
    }

    const debounce = new Debounce();

    const saveCameraState = (): void => {
      debounce.call(() => {
        const { x: px, y: py, z: pz } = controls.object.position;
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
  }, []);

  return <OrbitControls ref={controlsRef} makeDefault />;
}

export default PersistentOrbitControls;
