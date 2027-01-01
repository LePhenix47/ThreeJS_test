import Lights from "@/components/r3f/Lights/Lights";
import PersistentOrbitControls from "@/components/r3f/PersistentOrbitControls/PersistentOrbitControls";
import SceneEnvironment from "@/components/r3f/SceneEnvironment/SceneEnvironment";
import { CAMERA_CONFIG } from "../ThreeScene/ThreeScene";

function Experience() {
  return (
    <>
      <PersistentOrbitControls resetPosition={CAMERA_CONFIG.position} />

      <SceneEnvironment />
      <Lights />

      <mesh>
        <boxGeometry />
        <meshStandardMaterial color="mediumpurple" />
      </mesh>
    </>
  );
}

export default Experience;
