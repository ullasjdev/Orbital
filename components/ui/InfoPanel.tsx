"use client";
import { useMemo } from "react";
import { categoryById, FEATURED } from "@/lib/categories";
import { epochMs, orbitShape, telemetry, toSatrec } from "@/lib/orbit/propagate";
import { now, useStore } from "@/lib/store";
import { fmtLat, fmtLon, fmtUtc, useTicker } from "@/lib/use-ticker";

const Item = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between gap-3 border-b border-white/5 py-1">
    <dt className="text-slate-400">{k}</dt><dd className="text-right font-mono text-slate-100">{v}</dd>
  </div>
);

export function InfoPanel() {
  useTicker(250);
  const sat = useStore((s) => s.catalog.find((c) => c.id === s.selectedId));
  const select = useStore((s) => s.select);
  const follow = useStore((s) => s.follow);
  const setFollow = useStore((s) => s.setFollow);
  const rec = useMemo(() => (sat ? toSatrec(sat.omm) : null), [sat]);
  if (!sat) return null;
  const time = now();
  const t = rec && telemetry(rec, new Date(time));
  const o = orbitShape(sat.omm);
  const age = (time - epochMs(sat.omm)) / 86_400_000;
  const about = FEATURED.find((f) => f.id === sat.id)?.about;
  const km = (v: number) => `${v.toLocaleString("en-US", { maximumFractionDigits: 1 })} km`;

  return (
    <aside aria-label="Selected satellite" data-testid="info" data-lenis-prevent className="panel pointer-events-auto h-full overflow-y-auto p-4 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="label" style={{ color: categoryById(sat.category).color }}>{categoryById(sat.category).label}</p>
          <h2 className="text-lg font-semibold leading-tight text-white">{sat.name}</h2>
        </div>
        <button aria-label="Close" className="btn" onClick={() => select(null)}>✕</button>
      </div>
      {about && <p className="mt-2 text-slate-400">{about}</p>}
      <button className="btn mt-3 w-full" aria-pressed={follow} onClick={() => setFollow(!follow)}>{follow ? "Stop following" : "Follow with camera"}</button>

      <h3 className="label mt-4">Predicted position</h3>
      {t ? (
        <dl>
          <Item k="Latitude" v={fmtLat(t.latitude)} />
          <Item k="Longitude" v={fmtLon(t.longitude)} />
          <Item k="Altitude" v={km(t.altitudeKm)} />
          <Item k="Speed (inertial)" v={`${t.speedKmS.toFixed(3)} km/s`} />
          <Item k="Sunlight" v={t.sunlit} />
        </dl>
      ) : <p className="text-amber-300">SGP4 cannot propagate this object to the selected time (it may have decayed).</p>}

      <h3 className="label mt-4">Orbit</h3>
      <dl>
        <Item k="Period" v={`${o.periodMin.toFixed(2)} min`} />
        <Item k="Inclination" v={`${o.inclinationDeg.toFixed(3)}°`} />
        <Item k="Apogee" v={km(o.apogeeKm)} />
        <Item k="Perigee" v={km(o.perigeeKm)} />
        <Item k="Eccentricity" v={o.eccentricity.toFixed(6)} />
        <Item k="RAAN" v={`${o.raanDeg.toFixed(3)}°`} />
      </dl>

      <h3 className="label mt-4">Identity and data</h3>
      <dl>
        <Item k="NORAD ID" v={String(sat.id)} />
        <Item k="COSPAR ID" v={sat.intlDesignator || "—"} />
        <Item k="Element epoch" v={fmtUtc(sat.epochMs)} />
        <Item k="Retrieved" v={fmtUtc(Date.parse(sat.retrievedAt))} />
        <Item k="Time from epoch" v={`${age >= 0 ? "+" : "−"}${Math.abs(age).toFixed(2)} days`} />
      </dl>
      {Math.abs(age) > 7 && <p className="mt-2 text-amber-300">Over 7 days from the element epoch: treat this position as approximate.</p>}
    </aside>
  );
}
