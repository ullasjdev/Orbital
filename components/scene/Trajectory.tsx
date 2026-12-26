"use client";
/** Orbit (inertial) and ground track (Earth-fixed) of the selected satellite. */
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import { useMemo, useState } from "react";
import * as THREE from "three";
import { eciToGeodetic, geodeticToEcf, gstime } from "@/lib/orbit/sat";
import { categoryById } from "@/lib/categories";
import { toScene } from "@/lib/orbit/frames";
import { orbitShape, stateAt, toSatrec } from "@/lib/orbit/propagate";
import { now, useStore } from "@/lib/store";

const STEPS = 240;

/** Selected satellite plus a path centre time that advances in small steps. */
function usePathWindow() {
  const sat = useStore((s) => (s.selectedId === null ? undefined : s.catalog.find((c) => c.id === s.selectedId)));
  const rec = useMemo(() => (sat ? toSatrec(sat.omm) : null), [sat]);
  const periodMs = sat ? orbitShape(sat.omm).periodMin * 60_000 : 0;
  const [centre, setCentre] = useState(now);
  useFrame(() => {
    if (periodMs && Math.abs(now() - centre) > periodMs / 120) setCentre(now());
  });
  return { sat, rec, periodMs, centre };
}

export function OrbitPath() {
  const { sat, rec, periodMs, centre } = usePathWindow();
  const path = useMemo(() => {
    if (!sat || !rec) return null;
    const color = new THREE.Color(categoryById(sat.category).color);
    const past = color.clone().multiplyScalar(0.25);
    const points: [number, number, number][] = [];
    const colors: THREE.Color[] = [];
    for (let i = 0; i <= STEPS; i++) {
      const f = i / STEPS - 0.5;
      const s = stateAt(rec, new Date(centre + f * periodMs));
      if (!s) continue;
      points.push(toScene(s.position, [0, 0, 0]));
      colors.push(f < 0 ? past : color);
    }
    return points.length > 1 ? { points, colors } : null;
  }, [sat, rec, periodMs, centre]);
  return path ? <Line points={path.points} vertexColors={path.colors} lineWidth={1.6} transparent opacity={0.9} renderOrder={2} /> : null;
}

export function GroundTrack() {
  const { rec, periodMs, centre } = usePathWindow();
  const points = useMemo(() => {
    if (!rec) return null;
    const out: [number, number, number][] = [];
    for (let i = 0; i <= STEPS; i++) {
      const date = new Date(centre + (i / STEPS) * periodMs);
      const s = stateAt(rec, date);
      if (!s) continue;
      const geo = eciToGeodetic(s.position, gstime(date));
      out.push(toScene(geodeticToEcf({ ...geo, height: 40 }), [0, 0, 0]));
    }
    return out.length > 1 ? out : null;
  }, [rec, periodMs, centre]);
  return points ? <Line points={points} color="#8fd8ff" lineWidth={1} dashed dashSize={0.025} gapSize={0.018} transparent opacity={0.65} renderOrder={2} /> : null;
}
