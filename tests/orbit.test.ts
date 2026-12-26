/**
 * Reference values come from python-sgp4 (positions) and Astropy (TEME to
 * WGS-84). The element set is a real but historical ISS set (2019), used only
 * to check the maths. The app never ships or displays it.
 */
import { describe, expect, it } from "vitest";
import { buildCatalog, searchCatalog } from "../lib/catalog";
import { clockMode, liveClock, reanchor, simTime } from "../lib/clock";
import { EARTH_RADIUS_KM, toScene } from "../lib/orbit/frames";
import { orbitShape, stateAt, telemetry, toSatrec } from "../lib/orbit/propagate";
import { gstime } from "../lib/orbit/sat";
import type { OmmRecord } from "../lib/types";
import ref from "./reference.json";

const omm = ref.omm as unknown as OmmRecord;

describe("SGP4 from OMM", () => {
  const rec = toSatrec(omm)!;
  it.each(ref.states)("matches python-sgp4 and Astropy at $time", (s) => {
    const date = new Date(s.time);
    const state = stateAt(rec, date)!;
    // Date has millisecond resolution: ~8 m of travel
    expect(state.position.x).toBeCloseTo(s.r[0], 1);
    expect(state.position.y).toBeCloseTo(s.r[1], 1);
    expect(state.position.z).toBeCloseTo(s.r[2], 1);
    const t = telemetry(rec, date)!;
    expect(Math.abs(t.latitude - s.lat)).toBeLessThan(0.02);
    expect(Math.abs(t.longitude - s.lon)).toBeLessThan(0.02);
    expect(Math.abs(t.altitudeKm - s.alt)).toBeLessThan(0.1);
  });

  it("derives sensible orbit shape", () => {
    const o = orbitShape(omm);
    expect(o.periodMin).toBeCloseTo(92.9, 1);
    expect(o.inclinationDeg).toBeCloseTo(51.64, 2);
  });

  it("accepts catalogue numbers of 6 and 9 digits", () => {
    for (const id of [100001, 799500123]) {
      const r = toSatrec({ ...omm, NORAD_CAT_ID: id })!;
      expect(stateAt(r, new Date(ref.states[0].time))).not.toBeNull();
      const cat = buildCatalog({ stations: { group: "stations", status: "fresh", retrievedAt: ref.states[0].time, records: [{ ...omm, NORAD_CAT_ID: id }] } });
      expect(searchCatalog(cat, String(id))[0].id).toBe(id);
    }
  });
});

describe("scene frame", () => {
  it("is a right-handed, y-up rotation of the inertial frame", () => {
    const R = EARTH_RADIUS_KM;
    const x = toScene({ x: R, y: 0, z: 0 }), y = toScene({ x: 0, y: R, z: 0 }), z = toScene({ x: 0, y: 0, z: R });
    expect(z[1]).toBe(1);
    const cross = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    cross.forEach((c, i) => expect(c).toBeCloseTo(z[i]));
  });

  it("puts a satellite above the same texture point the telemetry reports", () => {
    // Undo the Earth mesh's GMST rotation, then read lon the way SphereGeometry maps UVs.
    const rec = toSatrec(omm)!;
    for (const s of ref.states) {
      const date = new Date(s.time);
      const [x, y, z] = toScene(stateAt(rec, date)!.position);
      const a = -gstime(date);
      const lx = x * Math.cos(a) + z * Math.sin(a), lz = -x * Math.sin(a) + z * Math.cos(a);
      // three.js: x = -cos(2πu) sinθ, z = sin(2πu) sinθ, lon = 360u - 180
      const u = (Math.atan2(lz, -lx) / (2 * Math.PI) + 1) % 1;
      const lon = u * 360 - 180;
      expect(Math.abs(((lon - s.lon + 540) % 360) - 180)).toBeLessThan(0.02);
      expect(Math.abs(Math.asin(y / Math.hypot(x, y, z)) * (180 / Math.PI) - s.lat)).toBeLessThan(0.25); // geocentric vs geodetic
    }
  });
});

describe("clock", () => {
  it("scales, pauses and labels modes", () => {
    let c = liveClock(1000);
    expect(clockMode(c, 5000)).toBe("live");
    c = reanchor(c, { speed: 60 }, 5000);
    expect(simTime(c, 6000)).toBe(65_000);
    expect(clockMode(c, 6000)).toBe("simulation");
    c = reanchor(c, { paused: true }, 6000);
    expect(simTime(c, 99_000)).toBe(65_000);
    expect(clockMode(c, 99_000)).toBe("paused");
  });
});
