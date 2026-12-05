/**
 * Column-major 4×4 matrix index lookup.
 *
 * Three.js stores matrices in column-major order, so the element at row r and
 * column c lives at index r + c * 4. Members are named rRcC (zero-indexed).
 * Use these instead of bare numbers when indexing into a Float32Array[16].
 *
 * @example
 * // output.x = row 0 of M dotted with [x, y, z, 1]
 * const ndcX = (m[M4.r0c0]*x + m[M4.r0c1]*y + m[M4.r0c2]*z + m[M4.r0c3]) / w;
 */
// prettier-ignore
export enum M4 {
  r0c0 = 0,  r0c1 = 4,  r0c2 = 8,  r0c3 = 12,
  r1c0 = 1,  r1c1 = 5,  r1c2 = 9,  r1c3 = 13,
  r2c0 = 2,  r2c1 = 6,  r2c2 = 10, r2c3 = 14,
  r3c0 = 3,  r3c1 = 7,  r3c2 = 11, r3c3 = 15,
}

/**
 * Named cells of a `THREE.PerspectiveCamera`'s `projectionMatrix` (symmetric frustum — no
 * `setViewOffset`). Every other cell is `0` for this matrix shape:
 *
 * ```text
 * [ clipX_byX     0         0       0       ]
 * [     0     clipY_byY     0       0       ]
 * [     0         0     clipZ_byZ clipZ_byW ]
 * [     0         0     perspW_byZ   0      ]
 * ```
 *
 * Every other cell is always 0 for this matrix shape, so only the non-zero
 * ones get named: X/Y clip-space scale, Z clip-space scale + translate (depth remap), and the
 * perspective-divide term that feeds view-space Z into clip-space W.
 */
// prettier-ignore
export enum PerspectiveProjectionMatrix {
  clipX_byX = M4.r0c0,
  clipY_byY = M4.r1c1,
  clipZ_byZ = M4.r2c2,
  clipZ_byW = M4.r2c3,
  perspW_byZ = M4.r3c2,
}
