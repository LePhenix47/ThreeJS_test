import Helpers from "@/components/r3f/Helpers/Helpers";
import Lights from "@/components/r3f/Lights/Lights";
import PersistentBlenderControls from "@/components/r3f/PersistentBlenderControls/PersistentBlenderControls";
import { useState } from "react";
import { ViewGizmo } from "three-blender-controls/r3f";
import { CAMERA_CONFIG } from "../ThreeScene/ThreeScene";

import * as THREE from "three";

function Experience() {
  const [hasActiveSphere, setHasActiveSphere] = useState(false);
  return (
    <>
      <PersistentBlenderControls resetPosition={CAMERA_CONFIG.position} />
      <Helpers />
      <ViewGizmo />

      <Lights />

      <group>
        <mesh rotation={[THREE.MathUtils.degToRad(45), 0, 0]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="mediumpurple" />
        </mesh>

        <mesh
          rotation={[THREE.MathUtils.degToRad(-90), 0, 0]}
          position={[-1, 1, 1]}
        >
          <planeGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="greenyellow" />
        </mesh>

        <mesh
          position={[1, 1, 1]}
          scale={0.5}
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
          <sphereGeometry args={[1, 32, 32]} />
          <meshStandardMaterial color={hasActiveSphere ? "blue" : "red"} />
        </mesh>
      </group>
    </>
  );
}

export default Experience;
