"use client";
import { useMemo } from "react";
import { FEATURED } from "@/lib/categories";
import { useStore } from "@/lib/store";
import { labelNodes, useHover } from "@/lib/ui-state";
import { telemetry, toSatrec } from "@/lib/orbit/propagate";
import { now } from "@/lib/store";

/** Name tags; their positions are written directly by the render loop. */
export function Labels() {
  const catalog = useStore((s) => s.catalog);
  const selectedId = useStore((s) => s.selectedId);
  const ids = new Set(FEATURED.map((f) => f.id).filter((id) => catalog.some((s) => s.id === id)));
  if (selectedId !== null) ids.add(selectedId);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {[...ids].map((id) => (
        <div key={id} ref={(node) => { if (!node) return; labelNodes.set(id, node); return () => { labelNodes.delete(id); }; }}
          className="group absolute left-0 top-0 opacity-0">
          <span className="ml-2 -mt-2 block whitespace-nowrap rounded border border-white/15 bg-black/55 px-1.5 py-0.5 font-mono text-[10px] text-slate-200 group-data-[selected=true]:border-sky-300 group-data-[selected=true]:text-sky-200">
            {FEATURED.find((f) => f.id === id)?.label ?? catalog.find((s) => s.id === id)?.name}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Tooltip() {
  const hover = useHover((s) => s.hover);
  const sat = useStore((s) => (hover ? s.catalog.find((c) => c.id === hover.id) : undefined));
  const rec = useMemo(() => (sat ? toSatrec(sat.omm) : null), [sat]);
  if (!hover || !sat) return null;
  const t = rec && telemetry(rec, new Date(now()));
  return (
    <div role="tooltip" className="panel pointer-events-none fixed z-40 px-3 py-2 text-xs" style={{ left: hover.x + 14, top: hover.y + 14 }}>
      <p className="font-semibold text-white">{sat.name}</p>
      <p className="font-mono text-[10px] text-slate-400">NORAD {sat.id}{t ? ` · ${Math.round(t.altitudeKm)} km · ${t.speedKmS.toFixed(2)} km/s` : ""}</p>
    </div>
  );
}
