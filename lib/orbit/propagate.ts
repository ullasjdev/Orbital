/** Pure SGP4 wrappers around satellite.js. No rendering code here. */
import {
  degreesLat, degreesLong, eciToGeodetic, gstime, jday, json2satrec, propagate,
  shadowFraction, sunPos, type SatRec,
} from "./sat";
import type { OmmRecord } from "../types";
import type { Vec3 } from "./frames";

export function toSatrec(omm: OmmRecord): SatRec | null {
  try {
    const rec = json2satrec(omm);
    return rec.error ? null : rec;
  } catch {
    return null;
  }
}

export function stateAt(rec: SatRec, date: Date): { position: Vec3; velocity: Vec3 } | null {
  const pv = propagate(rec, date);
  if (!pv || !pv.position || !pv.velocity) return null;
  const { position, velocity } = pv;
  if (!Number.isFinite(position.x + position.y + position.z)) return null;
  return { position, velocity };
}

/** Unit vector to the Sun in the inertial frame. */
export function sunDirection(date: Date): Vec3 {
  const { rsun } = sunPos(jday(date));
  const len = Math.hypot(rsun.x, rsun.y, rsun.z);
  return { x: rsun.x / len, y: rsun.y / len, z: rsun.z / len };
}

export interface Telemetry {
  latitude: number;
  longitude: number;
  altitudeKm: number;
  speedKmS: number;
  sunlit: "Sunlit" | "Penumbra" | "Eclipsed";
}

export function telemetry(rec: SatRec, date: Date): Telemetry | null {
  const s = stateAt(rec, date);
  if (!s) return null;
  const geo = eciToGeodetic(s.position, gstime(date));
  const shadow = shadowFraction(sunPos(jday(date)).rsun, s.position);
  return {
    latitude: degreesLat(geo.latitude),
    longitude: degreesLong(geo.longitude),
    altitudeKm: geo.height,
    speedKmS: Math.hypot(s.velocity.x, s.velocity.y, s.velocity.z),
    sunlit: shadow <= 0 ? "Sunlit" : shadow >= 1 ? "Eclipsed" : "Penumbra",
  };
}

const MU = 398600.4418;

export function orbitShape(omm: OmmRecord) {
  const n = (Number(omm.MEAN_MOTION) * 2 * Math.PI) / 86400; // rad/s
  const a = Math.cbrt(MU / (n * n));
  const e = Number(omm.ECCENTRICITY);
  return {
    periodMin: 1440 / Number(omm.MEAN_MOTION),
    semiMajorKm: a,
    apogeeKm: a * (1 + e) - 6378.137,
    perigeeKm: a * (1 - e) - 6378.137,
    inclinationDeg: Number(omm.INCLINATION),
    eccentricity: e,
    raanDeg: Number(omm.RA_OF_ASC_NODE),
  };
}

export const epochMs = (omm: OmmRecord) =>
  Date.parse(omm.EPOCH.endsWith("Z") ? omm.EPOCH : `${omm.EPOCH}Z`);
