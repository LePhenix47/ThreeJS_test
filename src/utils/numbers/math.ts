type DistanceOptions = {
  noSqrt?: boolean;
  subtract?: boolean;
};

export function distance(
  x: number,
  y: number,
  options: DistanceOptions = {},
): number {
  const { noSqrt = false, subtract = false } = options;

  const xSquared: number = x ** 2;
  const ySquared: number = y ** 2;

  const yMultiplier = subtract ? -1 : 1;
  const squared: number = xSquared + yMultiplier * ySquared;

  return noSqrt ? squared : Math.sqrt(squared);
}

/**
 * The signed angle (radians) to add to `from` to reach `to`, taking the shorter way around the
 * circle. Plain subtraction breaks once an angle has wrapped past a full turn — a camera azimuth
 * with no min/max limit set can keep growing past ±PI the longer it orbits one direction.
 */
export function shortestAngleDelta(from: number, to: number): number {
  const twoPi: number = Math.PI * 2;

  let delta: number = (to - from) % twoPi;
  if (delta > Math.PI) delta -= twoPi;
  if (delta < -Math.PI) delta += twoPi;

  return delta;
}

/**
 * Wraps `value` into `[0, max)`, looping back around instead of clamping — e.g. a screen
 * coordinate that should teleport to the opposite edge instead of stopping at it.
 */
export function wrapValue(value: number, max: number): number {
  return ((value % max) + max) % max;
}
