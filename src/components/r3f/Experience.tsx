import Lights from "@/components/r3f/Lights/Lights";
import PersistentBlenderControls from "@/components/r3f/PersistentBlenderControls/PersistentBlenderControls";
import SceneEnvironment from "@/components/r3f/SceneEnvironment/SceneEnvironment";
import { ViewGizmo } from "three-blender-controls/r3f";
import { CAMERA_CONFIG } from "../ThreeScene/ThreeScene";

function Experience() {
  return (
    <>
      <PersistentBlenderControls resetPosition={CAMERA_CONFIG.position} />
      <SceneEnvironment />
      <ViewGizmo />

      <Lights />

      <mesh>
        <boxGeometry />
        <meshStandardMaterial color="mediumpurple" />
      </mesh>
    </>
  );
}

export default Experience;
