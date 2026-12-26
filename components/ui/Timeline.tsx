"use client";
import { SPEEDS } from "@/lib/clock";
import { now, useStore } from "@/lib/store";
import { fmtUtc, useTicker } from "@/lib/use-ticker";
import { ModeBadge } from "./TopNav";

const RANGE_MIN = 24 * 60;

export function Timeline() {
  useTicker(250);
  const clock = useStore((s) => s.clock);
  const { setSpeed, togglePause, goLive, seek } = useStore.getState();
  const time = now();
  const offset = Math.round((time - Date.now()) / 60_000);
  const sign = offset >= 0 ? "+" : "−";
  const label = Math.abs(offset) < 1 ? "now" : `${sign}${Math.floor(Math.abs(offset) / 60)}h ${Math.abs(offset) % 60}m from now`;

  return (
    <section aria-label="Simulation timeline" data-enter className="panel pointer-events-auto px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button className="btn w-20" onClick={togglePause}>{clock.paused ? "▶ Resume" : "❚❚ Pause"}</button>
        <div role="group" aria-label="Simulation speed" className="flex gap-1">
          {SPEEDS.map((s) => (
            <button key={s} className="btn font-mono" aria-pressed={!clock.paused && clock.speed === s} onClick={() => setSpeed(s)}>{s}×</button>
          ))}
        </div>
        <button className="btn" onClick={goLive}>Reset to live</button>
        <div className="ml-auto text-right">
          <p data-testid="utc" className="font-mono text-sm text-white">{fmtUtc(time)}</p>
          <p className="font-mono text-[10px] text-slate-400">{label}</p>
        </div>
        <span className="hidden md:block"><ModeBadge /></span>
      </div>
      <div className="mt-2 flex items-center gap-3 font-mono text-[10px] text-slate-500">
        <span>−24h</span>
        <input type="range" aria-label="Predict position, minutes from now" min={-RANGE_MIN} max={RANGE_MIN} step={1}
          value={Math.max(-RANGE_MIN, Math.min(RANGE_MIN, offset))}
          onChange={(e) => seek(Date.now() + Number(e.target.value) * 60_000)}
          className="h-1 flex-1 cursor-pointer accent-sky-400" />
        <span>+24h</span>
      </div>
    </section>
  );
}
