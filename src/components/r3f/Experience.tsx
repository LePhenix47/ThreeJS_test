import Lights from "@/components/r3f/Lights/Lights";
import PersistentBlenderControls from "@/components/r3f/PersistentBlenderControls/PersistentBlenderControls";
import SceneEnvironment from "@/components/r3f/SceneEnvironment/SceneEnvironment";
import { useRef, useState } from "react";
import { ViewGizmo } from "three-blender-controls/r3f";
import { CAMERA_CONFIG } from "../ThreeScene/ThreeScene";

import * as THREE from "three";
import { useThree, useFrame } from "@react-three/fiber";
import CustomObject from "./CustomObject/CustomObject";

function Experience() {
  const canvasWrapper = useThree(({ gl }) => gl.domElement.parentElement);

  const [hasActiveSphere, setHasActiveSphere] = useState(false);

  const groupRef = useRef<THREE.Group>(null);
  const cubeMeshRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }, delta: number, frame?: XRFrame) => {
    // const cubeMesh = cubeMeshRef.current;
    // if (cubeMesh) {
    //   cubeMesh.rotation.y += delta;
    // }
    // const group = groupRef.current;
    // if (group) {
    //   group.rotation.z = Math.sin(clock.elapsedTime);
    // }
  });

  return (
    <>
      <PersistentBlenderControls resetPosition={CAMERA_CONFIG.position} />
      <SceneEnvironment />
      <ViewGizmo container={canvasWrapper || undefined} />;
      <Lights />
      <CustomObject />
      <group ref={groupRef}>
        <mesh rotation-x={0} position={[4, 0.5, 0]} ref={cubeMeshRef}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="mediumpurple" />
        </mesh>

        <mesh
          rotation={[THREE.MathUtils.degToRad(-90), 0, 0]}
          position={[0, 0, 0]}
          scale={10}
        >
          <planeGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="greenyellow" />
        </mesh>

        <mesh
          position={[-4, 0.5, 0]}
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
          <meshStandardMaterial color={hasActiveSphere ? "cyan" : "yellow"} />
        </mesh>
      </group>
    </>
  );
}

export default Experience;
