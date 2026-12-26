import * as THREE from "three";

export type BoundingBox3D = {
  width: number;
  height: number;
  depth: number;
  min: THREE.Vector3;
  max: THREE.Vector3;
};

/** Returns the world-space size and corners of `object`'s axis-aligned bounding box. */
export function getBoundingBox3D(object: THREE.Object3D): BoundingBox3D {
  // ? Three.js counterpart of getBoundingClientRect: covers the object and all its children
  const box = new THREE.Box3().setFromObject(object);
  const { x: width, y: height, z: depth } = box.getSize(new THREE.Vector3());
  const { min, max } = box;

  return { width, height, depth, min, max };
}
