import * as THREE from "three";
import { PerspectiveProjectionMatrix } from "@/utils/enums/matrices";

// ? CSS's Y axis points down, WebGL's points up.
const NEGATE_Y = new THREE.Vector3(1, -1, 1);
const MATRIX_EPSILON = 1e-10;

/**
 * Focal length in CSS px that makes `perspective(fov)` match a perspective camera's real
 * FOV/aspect at the given viewport height. `clipY_byY` is the projection matrix's Y-scale term.
 */
export function toCssPerspective(
  camera: THREE.PerspectiveCamera,
  viewportHeight: number,
): number {
  const { elements } = camera.projectionMatrix;
  return elements[PerspectiveProjectionMatrix.clipY_byY] * (viewportHeight / 2);
}

/**
 * The `matrix3d(...)` CSS function placing a DOM element at `object`'s world transform, as seen
 * through `camera` — the same math `CSS3DRenderer` uses (world matrix + camera inverse, with
 * the Y-axis sign flips CSS vs WebGL need), folded into one matrix for a single element. Caller
 * supplies any further transform functions (e.g. a recentering `translate()`) around it.
 */
export function toCssObjectTransform(
  object: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  viewport: { width: number; height: number },
): string {
  const { width, height } = viewport;
  const widthHalf = width / 2;
  const heightHalf = height / 2;
  const fov = toCssPerspective(camera, height);

  // ? Pre-multiplying by a Y-flip scale matrix negates the camera matrix's whole Y row
  // ? (including its Y position) — flips view-space Y to match CSS's downward Y axis.
  const cameraMatrix = new THREE.Matrix4()
    .makeScale(1, -1, 1)
    .multiply(camera.matrixWorldInverse);

  // ? Post-multiplying instead only flips the object's local Y-axis basis vector, leaving
  // ? its translation (position) untouched — a different fix for the same axis mismatch.
  const objectMatrix = object.matrixWorld.clone().scale(NEGATE_Y);

  const combinedMatrix = new THREE.Matrix4()
    .makeTranslation(widthHalf, heightHalf, 0)
    .multiply(new THREE.Matrix4().makeTranslation(0, 0, fov))
    .multiply(cameraMatrix)
    .multiply(objectMatrix);

  return `matrix3d(${matrix4ToCss(combinedMatrix)})`;
}

function matrix4ToCss(matrix: THREE.Matrix4): string {
  return matrix.elements
    .map((value) => (Math.abs(value) < MATRIX_EPSILON ? 0 : value))
    .join(",");
}
