import Enum from "@/utils/enums";
import { SpaceEnum } from "@/utils/enums/space-color";
import { VerticesCount } from "@/utils/enums/vertices";
import { randomInRange } from "@/utils/numbers/range";

function CustomObject() {
  const verticesCount: number = 10 * VerticesCount.Triangle;

  const vec3Stride: number = Enum.length(SpaceEnum);
  const positions = new Float32Array(verticesCount * vec3Stride);

  const max: number = 3 / 2;
  const min: number = -max;

  for (let i = 0; i < positions.length; i++) {
    const i3: number = i * vec3Stride;

    positions[i3 + SpaceEnum.X] = randomInRange({
      min,
      max,
    });

    positions[i3 + SpaceEnum.Y] = randomInRange({
      min,
      max,
    });

    positions[i3 + SpaceEnum.Z] = randomInRange({
      min,
      max,
    });
  }

  return (
    <mesh position={[0, 0.5, 0]}>
      <bufferGeometry>
        {/* <bufferAttribute attach={"attributes-position"} /> */}
      </bufferGeometry>

      <meshStandardMaterial color="red" />
    </mesh>
  );
}

export default CustomObject;
