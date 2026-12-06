import * as THREE from "three";
import { PerspectiveProjectionMatrix } from "@/utils/enums/matrices";

// ? CSS's Y axis points down, WebGL's points up — reused below for both the camera-side
// ? (pre-multiply) and object-side (post-multiply) flips.
const Y_FLIP_MATRIX = new THREE.Matrix4().makeScale(1, -1, 1);
const MATRIX_EPSILON = 1e-10;

/**
 * Focal length in CSS px that makes `perspective(fov)` match a perspective camera's real
 * FOV/aspect at the given viewport height. `clipY_byY` is the projection matrix's Y-scale term.
 *
 * Assumes `camera.projectionMatrix` is current (call `updateProjectionMatrix()` after changing
 * camera parameters).
 */
export function toCssPerspective(
  camera: THREE.PerspectiveCamera,
  viewportHeight: number,
): number {
  const { elements } = camera.projectionMatrix;
  return elements[PerspectiveProjectionMatrix.clipY_byY] * (viewportHeight / 2);
}

/**
 * The `matrix3d(...)` CSS function for a DOM element at `object`'s world transform, as seen
 * through `camera` — the same math `CSS3DRenderer` uses (world matrix + camera inverse, with
 * the Y-axis sign flips CSS vs WebGL need), folded into one matrix for a single element.
 *
 * Two things the caller still owns: the element's own `translate(-50%, -50%)` recentering (its
 * untransformed origin lands at `object`'s screen position, not its center), and a
 * `perspective(<toCssPerspective(camera, height)>)` applied to an ancestor — without that, the
 * depth translation baked into this matrix has nothing to foreshorten against.
 *
 * Assumes `camera.matrixWorldInverse` and `object.matrixWorld` are current — both are kept
 * current automatically during `WebGLRenderer.render()`.
 */
export function toCssObjectTransform(
  object: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  viewport: { readonly width: number; readonly height: number },
): string {
  const { width, height } = viewport;
  const perspectivePx = toCssPerspective(camera, height);

  // ? Corrects the position handed off to CSS's downward Y axis.
  const viewMatrix = new THREE.Matrix4().multiplyMatrices(
    Y_FLIP_MATRIX,
    camera.matrixWorldInverse,
  );

  // ? Corrects the DOM element's own orientation — flip sits on the right of `matrixWorld` so
  // ? it only touches local basis vectors, leaving world position untouched. Both flips apply
  // ? together; one doesn't substitute for the other.
  const modelMatrix = new THREE.Matrix4().multiplyMatrices(
    object.matrixWorld,
    Y_FLIP_MATRIX,
  );

  const combinedMatrix = new THREE.Matrix4()
    .makeTranslation(width / 2, height / 2, perspectivePx)
    .multiply(viewMatrix)
    .multiply(modelMatrix);

  return `matrix3d(${matrix4ToCss(combinedMatrix)})`;
}

function matrix4ToCss(matrix: THREE.Matrix4): string {
  return matrix.elements.map(cleanComponent).join(",");
}

function cleanComponent(value: number): number {
  return Math.abs(value) < MATRIX_EPSILON ? 0 : value;
}
