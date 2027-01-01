import Enum from "@/utils/enums";
import { SpaceEnum } from "@/utils/enums/space-color";
import { VerticesCount } from "@/utils/enums/vertices";
import { randomInRange } from "@/utils/numbers/range";
import { useMemo } from "react";

import * as THREE from "three";

function CustomObject() {
  const verticesCount: number = 10 * VerticesCount.Triangle;

  const vec3Stride: number = Enum.length(SpaceEnum);

  const positionsArray = useMemo(() => {
    const array = new Float32Array(verticesCount);

    const max: number = 3 / 2;
    const min: number = -max;

    for (let i = 0; i < array.length; i++) {
      const i3: number = i * vec3Stride;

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

  return (
    <mesh position={[0, 0.5, 0]}>
      <bufferGeometry>
        <bufferAttribute
          attach={"attributes-position"}
          count={verticesCount}
          args={[positionsArray, vec3Stride]}
        />
      </bufferGeometry>

      <meshStandardMaterial color="red" side={THREE.DoubleSide} />
    </mesh>
  );
}

export default CustomObject;
