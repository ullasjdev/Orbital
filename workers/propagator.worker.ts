/** Runs SGP4 for the whole catalogue off the main thread. */
import type { SatRec } from "../lib/orbit/sat";
import { toScene } from "../lib/orbit/frames";
import { stateAt, toSatrec } from "../lib/orbit/propagate";
import type { OmmRecord } from "../lib/types";

export type ToWorker =
  | { type: "load"; generation: number; records: OmmRecord[] }
  | { type: "tick"; generation: number; time: number };

export interface FromWorker {
  generation: number;
  time: number;
  /** Scene units. NaN marks an object SGP4 could not propagate. */
  positions: Float32Array;
  /** Scene units per second. */
  velocities: Float32Array;
  failed: number;
}

let recs: (SatRec | null)[] = [];
const ctx = self as unknown as { onmessage: (e: MessageEvent<ToWorker>) => void; postMessage: (m: FromWorker, t: Transferable[]) => void };

ctx.onmessage = ({ data }) => {
  if (data.type === "load") {
    recs = data.records.map(toSatrec);
    return;
  }
  const date = new Date(data.time);
  const positions = new Float32Array(recs.length * 3);
  const velocities = new Float32Array(recs.length * 3);
  const p: [number, number, number] = [0, 0, 0];
  let failed = 0;
  recs.forEach((rec, i) => {
    const s = rec && stateAt(rec, date);
    if (!s) {
      failed++;
      positions.fill(NaN, i * 3, i * 3 + 3);
      return;
    }
    positions.set(toScene(s.position, p), i * 3);
    velocities.set(toScene(s.velocity, p), i * 3);
  });
  ctx.postMessage({ generation: data.generation, time: data.time, positions, velocities, failed },
    [positions.buffer, velocities.buffer]);
};
