/** Simulation clock: simTime = anchorSim + (realNow - anchorReal) * speed. */
export interface ClockState { anchorSim: number; anchorReal: number; speed: number; paused: boolean }

export const SPEEDS = [1, 10, 60, 300, 1000] as const;
export const LIVE_TOLERANCE_MS = 2000;

export const liveClock = (now = Date.now()): ClockState => ({ anchorSim: now, anchorReal: now, speed: 1, paused: false });

export const simTime = (c: ClockState, now = Date.now()) =>
  c.paused ? c.anchorSim : c.anchorSim + (now - c.anchorReal) * c.speed;

/** Apply a change without making the simulated time jump. */
export const reanchor = (c: ClockState, patch: Partial<ClockState>, now = Date.now()): ClockState => ({
  ...c, anchorSim: simTime(c, now), anchorReal: now, ...patch,
});

export type Mode = "live" | "paused" | "simulation";
export function clockMode(c: ClockState, now = Date.now()): Mode {
  if (c.paused) return "paused";
  return c.speed === 1 && Math.abs(simTime(c, now) - now) < LIVE_TOLERANCE_MS ? "live" : "simulation";
}
