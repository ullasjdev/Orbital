"use client";
import { CATEGORIES } from "@/lib/categories";
import { clockMode } from "@/lib/clock";
import { useStore } from "@/lib/store";
import { controlsApi } from "@/lib/ui-state";
import { fmtUtc, useTicker } from "@/lib/use-ticker";

export function ModeBadge() {
  useTicker(500);
  const clock = useStore((s) => s.clock);
  const mode = clockMode(clock);
  const style = { live: "border-emerald-400/50 text-emerald-300", simulation: "border-amber-400/60 text-amber-300", paused: "border-slate-400/50 text-slate-300" }[mode];
  const text = { live: "LIVE", simulation: "SIMULATION", paused: "PAUSED" }[mode];
  return <span data-testid="mode" className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] tracking-widest ${style}`}>{mode === "live" && "● "}{text}</span>;
}

/** Summary of where the orbital data came from and how old it is. */
function DataStatus() {
  const groups = useStore((s) => s.groups);
  const enabled = useStore((s) => s.enabled);
  const count = useStore((s) => s.catalog.length);
  const load = useStore((s) => s.load);
  const wanted = CATEGORIES.filter((c) => enabled[c.id]).map((c) => [c, groups[c.group]] as const);
  const loading = wanted.some(([, g]) => !g || g.loading);
  const errors = wanted.filter(([, g]) => g?.error);
  const stale = wanted.filter(([, g]) => g?.data?.status === "stale");
  const retrieved = Object.values(groups).flatMap((g) => (g.data ? [Date.parse(g.data.retrievedAt)] : []));
  const dot = errors.length ? "bg-red-400" : stale.length ? "bg-amber-400" : loading ? "bg-sky-400 animate-pulse" : "bg-emerald-400";
  const problems = [
    ...errors.map(([c, g]) => `${c.label}: ${g!.error}`),
    ...stale.map(([c, g]) => `${c.label}: using cached copy. ${g!.data!.warning ?? ""}`),
  ];
  return (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-mono text-[11px] text-slate-300">
        <span className={`h-2 w-2 rounded-full ${dot}`} />
        <span data-testid="count">{loading && !count ? "Loading orbital data…" : `${count.toLocaleString("en-US")} objects`}</span>
      </summary>
      <div className="panel absolute right-0 top-7 z-30 w-72 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
        <p>Source: CelesTrak GP (OMM JSON)</p>
        <p>Last retrieved: {retrieved.length ? fmtUtc(Math.max(...retrieved)) : "not yet"}</p>
        {problems.map((p) => <p key={p} className="mt-1 text-amber-300">{p}</p>)}
        <button className="btn mt-2 w-full" onClick={() => wanted.forEach(([c]) => load(c.group))}>Check for updates</button>
        <p className="mt-2 text-slate-500">The server downloads each group at most once every 2 hours.</p>
      </div>
    </details>
  );
}

export function TopNav({ onAnalytics }: { onAnalytics: () => void }) {
  return (
    <header data-enter className="panel pointer-events-auto absolute inset-x-3 top-3 z-20 flex items-center justify-between gap-3 px-4 py-2.5">
      <div className="flex items-center gap-3">
        <h1 className="text-sm font-semibold tracking-[0.35em] text-white">ORBITAL</h1>
        <ModeBadge />
      </div>
      <nav className="flex items-center gap-2 sm:gap-4">
        <DataStatus />
        <button className="btn hidden sm:block" onClick={() => controlsApi.resetView?.()}>Reset view</button>
        <button className="btn" onClick={onAnalytics}>Analytics</button>
      </nav>
    </header>
  );
}
