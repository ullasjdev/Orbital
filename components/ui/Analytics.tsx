"use client";
import { useMemo, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CATEGORIES } from "@/lib/categories";
import { orbitShape, telemetry, toSatrec } from "@/lib/orbit/propagate";
import { now, useStore } from "@/lib/store";
import { useTicker } from "@/lib/use-ticker";

const axis = { stroke: "#64748b", fontSize: 11, tickLine: false } as const;
const tip = { contentStyle: { background: "#0b1220", border: "1px solid #1e293b", borderRadius: 8, fontSize: 12 }, itemStyle: { color: "#e2e8f0" }, cursor: { fill: "#ffffff0d" } };

function Card({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <figure className="panel p-4">
      <figcaption>
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <p className="mb-3 text-xs text-slate-400">{note}</p>
      </figcaption>
      <div className="h-60">{children}</div>
    </figure>
  );
}

function histogram(values: number[], bins: [string, number][]) {
  const out = bins.map(([name]) => ({ name, count: 0 }));
  for (const v of values) out[bins.findIndex(([, max]) => v < max)].count++;
  return out;
}

const Bars = ({ data, color }: { data: { name: string; count: number; color?: string }[]; color: string }) => (
  <ResponsiveContainer>
    <BarChart data={data}>
      <CartesianGrid stroke="#ffffff0f" vertical={false} />
      <XAxis dataKey="name" {...axis} interval={0} angle={-35} textAnchor="end" height={72} />
      <YAxis {...axis} width={44} allowDecimals={false} />
      <Tooltip {...tip} />
      <Bar dataKey="count" name="Objects" fill={color} radius={[3, 3, 0, 0]} isAnimationActive={false}>
        {data.map((d) => <Cell key={d.name} fill={d.color ?? color} />)}
      </Bar>
    </BarChart>
  </ResponsiveContainer>
);

/** Altitude of the selected object over one revolution from the current time. */
function SelectedAltitude() {
  const sat = useStore((s) => s.catalog.find((c) => c.id === s.selectedId));
  const tick = useTicker(5000);
  const data = useMemo(() => {
    const rec = sat && toSatrec(sat.omm);
    if (!sat || !rec) return [];
    const period = orbitShape(sat.omm).periodMin, start = now();
    return Array.from({ length: 91 }, (_, i) => {
      const min = (i / 90) * period;
      const t = telemetry(rec, new Date(start + min * 60_000));
      return { min: Math.round(min), altitude: t ? Math.round(t.altitudeKm * 10) / 10 : null };
    });
    // recompute on a slow tick so the window follows the clock
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sat, tick]);
  return (
    <Card title={sat ? `${sat.name}: altitude over one orbit` : "Altitude over one orbit"} note="Kilometres above the WGS-84 ellipsoid, predicted from the current simulation time.">
      {data.length ? (
        <ResponsiveContainer>
          <LineChart data={data}>
            <CartesianGrid stroke="#ffffff0f" vertical={false} />
            <XAxis dataKey="min" {...axis} unit=" min" minTickGap={40} />
            <YAxis {...axis} width={52} domain={["auto", "auto"]} />
            <Tooltip {...tip} />
            <Line dataKey="altitude" name="Altitude (km)" stroke="#7dd3fc" dot={false} strokeWidth={2} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      ) : <p className="grid h-full place-items-center text-sm text-slate-500">Select a satellite to plot it.</p>}
    </Card>
  );
}

export function Analytics() {
  const catalog = useStore((s) => s.catalog);
  const enabled = useStore((s) => s.enabled);
  const stats = useMemo(() => {
    const visible = catalog.filter((s) => enabled[s.category]);
    const shapes = visible.map((s) => orbitShape(s.omm));
    return {
      total: visible.length,
      altitude: histogram(shapes.map((o) => (o.apogeeKm + o.perigeeKm) / 2),
        [["<450", 450], ["450–600", 600], ["600–900", 900], ["900–2k", 2000], ["2k–18k", 18000], ["18k–24k", 24000], ["24k–35k", 35000], ["35k–37k", 37000], [">37k", Infinity]]),
      inclination: histogram(shapes.map((o) => o.inclinationDeg),
        [["0–10°", 10], ["10–30°", 30], ["30–45°", 45], ["45–60°", 60], ["60–80°", 80], ["80–95°", 95], ["95–110°", 110], [">110°", Infinity]]),
      category: CATEGORIES.map((c) => ({ name: c.label, color: c.color, count: visible.filter((s) => s.category === c.id).length })).filter((c) => c.count),
      age: histogram(visible.map((s) => (Date.now() - s.epochMs) / 3_600_000),
        [["<12h", 12], ["12–24h", 24], ["1–2d", 48], ["2–7d", 168], ["7–30d", 720], [">30d", Infinity]]),
    };
  }, [catalog, enabled]);

  return (
    <section id="analytics" className="relative mx-auto max-w-6xl px-4 py-16">
      <h2 className="text-2xl font-semibold text-white">Orbital analytics</h2>
      <p className="mb-6 text-sm text-slate-400">{stats.total.toLocaleString("en-US")} objects in the categories you have switched on.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Mean altitude" note="Kilometres, from each element set's mean motion."><Bars data={stats.altitude} color="#38bdf8" /></Card>
        <Card title="Inclination" note="Angle between orbit and equator."><Bars data={stats.inclination} color="#a78bfa" /></Card>
        <Card title="Categories" note="Each object is counted once."><Bars data={stats.category} color="#94a3b8" /></Card>
        <Card title="Element set age" note="Time since epoch; older elements predict less accurately."><Bars data={stats.age} color="#fbbf24" /></Card>
        <div className="md:col-span-2"><SelectedAltitude /></div>
      </div>
      <p className="mt-8 text-xs leading-relaxed text-slate-500">
        Orbital data: CelesTrak. Positions are SGP4 predictions, not spacecraft telemetry. Earth day, night, water and relief
        imagery: NASA-derived textures distributed with three-globe. Cloud layer: Solar System Scope (CC BY 4.0), via the
        three.js examples; it is a static image, not current weather.
      </p>
    </section>
  );
}
