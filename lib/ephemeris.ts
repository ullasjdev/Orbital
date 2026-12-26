/** Main-thread handle on the worker; holds the latest buffers for rendering. */
import type { FromWorker, ToWorker } from "../workers/propagator.worker";
import type { SatelliteMeta } from "./types";

export const ephemeris = {
  generation: 0,
  time: 0,
  positions: new Float32Array(0),
  velocities: new Float32Array(0),
  failed: 0,
  version: 0,
};

let worker: Worker | null = null;
let busy = false;

function ensureWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("../workers/propagator.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    busy = false;
    if (data.generation !== ephemeris.generation) return;
    Object.assign(ephemeris, data);
    ephemeris.version++;
  };
  return worker;
}

export function loadCatalog(catalog: SatelliteMeta[]) {
  ephemeris.generation++;
  ephemeris.positions = new Float32Array(0);
  ephemeris.velocities = new Float32Array(0);
  ephemeris.version++;
  busy = false;
  ensureWorker().postMessage({ type: "load", generation: ephemeris.generation, records: catalog.map((s) => s.omm) } satisfies ToWorker);
}

/** Ask for new positions once the current ones are ~1 s old (wall clock or simulated). */
let lastRequest = 0;
export function requestPositions(time: number) {
  if (!worker || busy) return;
  const stale = !ephemeris.positions.length || Math.abs(time - ephemeris.time) > 20_000 ||
    (time !== ephemeris.time && performance.now() - lastRequest > 1000);
  if (!stale) return;
  busy = true;
  lastRequest = performance.now();
  worker.postMessage({ type: "tick", generation: ephemeris.generation, time } satisfies ToWorker);
}

/** Current scene position of one object, extrapolated exactly as the shader does it. */
export function positionOf(i: number, time: number, out: { x: number; y: number; z: number }) {
  const p = ephemeris.positions, v = ephemeris.velocities, j = i * 3;
  if (j >= p.length || Number.isNaN(p[j])) return false;
  const dt = (time - ephemeris.time) / 1000;
  const r = Math.hypot(p[j], p[j + 1], p[j + 2]);
  const g = (-GRAVITY / (r * r * r)) * 0.5 * dt * dt;
  out.x = p[j] * (1 + g) + v[j] * dt;
  out.y = p[j + 1] * (1 + g) + v[j + 1] * dt;
  out.z = p[j + 2] * (1 + g) + v[j + 2] * dt;
  return true;
}

/** Earth's GM in scene units^3 / s^2. */
export const GRAVITY = 398600.4418 / 6378.137 ** 3;
