/**
 * Frames.
 * SGP4 outputs TEME (km, inertial): x to the equinox, z to the north pole.
 * The scene is the same inertial frame with three.js's y-up axes, in Earth radii.
 * The Earth mesh is Earth-fixed (ECEF) and is rotated by sidereal time (GMST).
 */
export const EARTH_RADIUS_KM = 6378.137;
export const POLAR_RATIO = 6356.752314 / EARTH_RADIUS_KM;

export interface Vec3 { x: number; y: number; z: number }

/** TEME or ECEF km to scene units. (x, y, z) -> (x, z, -y) is a proper rotation. */
export function toScene(v: Vec3, out: [number, number, number] = [0, 0, 0]) {
  out[0] = v.x / EARTH_RADIUS_KM;
  out[1] = v.z / EARTH_RADIUS_KM;
  out[2] = -v.y / EARTH_RADIUS_KM;
  return out;
}
