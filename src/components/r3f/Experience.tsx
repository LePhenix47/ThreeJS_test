import Helpers from "@/components/r3f/Helpers/Helpers";
import Lights from "@/components/r3f/Lights/Lights";
import PersistentBlenderControls from "@/components/r3f/PersistentBlenderControls/PersistentBlenderControls";
import { ViewGizmo } from "three-blender-controls/r3f";
import { CAMERA_CONFIG } from "../ThreeScene/ThreeScene";

function Experience() {
  return (
    <>
      <PersistentBlenderControls resetPosition={CAMERA_CONFIG.position} />
      <Helpers />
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
