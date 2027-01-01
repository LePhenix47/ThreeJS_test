import Enum from "@/utils/enums";
import { SpaceEnum } from "@/utils/enums/space-color";
import { VerticesCount } from "@/utils/enums/vertices";
import { randomInRange } from "@/utils/numbers/range";
import { useLayoutEffect, useMemo, useRef } from "react";

import * as THREE from "three";

const VERTICES_COUNT: number = 10 * VerticesCount.Triangle;
const VEC3_STRIDE: number = Enum.length(SpaceEnum);

function CustomObject() {
  const positionsArray = useMemo(() => {
    const array = new Float32Array(VERTICES_COUNT * VEC3_STRIDE);

    const max: number = 3 / 2;
    const min: number = -max;

    for (let i = 0; i < VERTICES_COUNT; i++) {
      const i3: number = i * VEC3_STRIDE;

      array[i3 + SpaceEnum.X] = randomInRange({
        min,
        max,
      });

      array[i3 + SpaceEnum.Y] = randomInRange({
        min,
        max,
      });

      array[i3 + SpaceEnum.Z] = randomInRange({
        min,
        max,
      });
    }

    return array;
  }, []);

  const geometryRef = useRef<THREE.BufferGeometry>(null);

  useLayoutEffect(() => {
    const bufferGeometry = geometryRef.current;
    if (!bufferGeometry) return;

    bufferGeometry.computeVertexNormals();
  }, [positionsArray]);

  return (
    <mesh position={[0, 0.5, 0]}>
      <bufferGeometry ref={geometryRef}>
        <bufferAttribute
          attach={"attributes-position"}
          // args={[positionsArray, VEC3_STRIDE]}
        />
      </bufferGeometry>

      <meshStandardMaterial color="red" side={THREE.DoubleSide} />
    </mesh>
  );
}

export default CustomObject;
