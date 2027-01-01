import { useEffect, useRef } from "react";
import * as THREE from "three";

function CustomObject() {
  return (
    <mesh position={[0, 0.5, 0]}>
      <boxGeometry />
      <meshStandardMaterial color="red" />
    </mesh>
  );
}

export default CustomObject;
