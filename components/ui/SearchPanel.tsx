"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { searchCatalog } from "@/lib/catalog";
import { CATEGORIES, categoryById, FEATURED } from "@/lib/categories";
import { toSatrec, telemetry } from "@/lib/orbit/propagate";
import { now, useStore } from "@/lib/store";
import { fmtLat, fmtLon, useTicker } from "@/lib/use-ticker";
import type { SatelliteMeta } from "@/lib/types";

/** Name plus current sub-satellite point, computed from live elements. */
function Row({ sat, title }: { sat: SatelliteMeta; title?: string }) {
  const selected = useStore((s) => s.selectedId === sat.id);
  const select = useStore((s) => s.select);
  const rec = useMemo(() => toSatrec(sat.omm), [sat]);
  const t = rec && telemetry(rec, new Date(now()));
  return (
    <li>
      <button onClick={() => select(sat.id)} aria-pressed={selected}
        className={`w-full rounded-md px-2 py-1.5 text-left transition hover:bg-white/8 ${selected ? "bg-white/12" : ""}`}>
        <span className="flex items-center gap-2 text-[13px] text-slate-100">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: categoryById(sat.category).color }} />
          <span className="truncate">{title ?? sat.name}</span>
          <span className="ml-auto font-mono text-[10px] text-slate-500">{sat.id}</span>
        </span>
        <span className="block pl-3.5 font-mono text-[10px] text-slate-400">
          {t ? `${fmtLat(t.latitude)}  ${fmtLon(t.longitude)}  ${Math.round(t.altitudeKm).toLocaleString("en-US")} km` : "position unavailable"}
        </span>
      </button>
    </li>
  );
}

export function SearchPanel() {
  useTicker(1000);
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const catalog = useStore((s) => s.catalog);
  const groups = useStore((s) => s.groups);
  const enabled = useStore((s) => s.enabled);
  const toggle = useStore((s) => s.toggle);
  const select = useStore((s) => s.select);
  const results = useMemo(() => searchCatalog(catalog, deferred), [catalog, deferred]);
  const featured = FEATURED.flatMap((f) => {
    const sat = catalog.find((s) => s.id === f.id);
    return sat ? [{ sat, label: f.label }] : [];
  });
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const s of catalog) m[s.category] = (m[s.category] ?? 0) + 1;
    return m;
  }, [catalog]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3">
      <form onSubmit={(e) => { e.preventDefault(); const [top] = searchCatalog(catalog, query, 1); if (top) select(top.id); }}>
        <label className="sr-only" htmlFor="search">Search satellites</label>
        <input id="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, NORAD ID or COSPAR ID"
          autoComplete="off" className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-400/60" />
      </form>

      <fieldset className="flex flex-wrap gap-1.5">
        <legend className="sr-only">Categories</legend>
        {CATEGORIES.map((c) => {
          const g = groups[c.group];
          return (
            <button key={c.id} type="button" aria-pressed={enabled[c.id]} onClick={() => toggle(c.id)}
              title={g?.error ?? undefined}
              className={`flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] transition ${enabled[c.id] ? "border-white/25 bg-white/10 text-white" : "border-white/8 text-slate-500"}`}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: enabled[c.id] ? c.color : "#475569" }} />
              {c.label}
              <span className="font-mono text-[10px] text-slate-400">{g?.loading ? "…" : g?.error && !g.data ? "!" : counts[c.id] ?? ""}</span>
            </button>
          );
        })}
      </fieldset>

      <div className="min-h-0 flex-1 overflow-y-auto" data-lenis-prevent>
        <h2 className="label px-2 pb-1">{deferred.trim() ? `Results (${results.length}${results.length === 60 ? "+" : ""})` : "Well-known satellites"}</h2>
        <ul>
          {deferred.trim()
            ? results.map((s) => <Row key={s.id} sat={s} />)
            : featured.map(({ sat, label }) => <Row key={sat.id} sat={sat} title={`${label} · ${sat.name}`} />)}
        </ul>
        {deferred.trim() && !results.length && <p className="px-2 text-xs text-slate-400">No match in the loaded categories. Turn on “All other active” to search more.</p>}
        {!deferred.trim() && !featured.length && <p className="px-2 text-xs text-slate-400">{catalog.length ? "None of these are in the loaded data." : "Waiting for orbital data."}</p>}
      </div>
    </div>
  );
}
