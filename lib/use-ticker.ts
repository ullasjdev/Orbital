"use client";
import { useEffect, useState } from "react";

/** Re-render on an interval, so text readouts follow the clock cheaply. */
export function useTicker(ms = 500) {
  const [n, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => set((v) => v + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
  return n;
}

export const fmtUtc = (ms: number) => new Date(ms).toISOString().replace("T", " ").slice(0, 19) + " UTC";
export const fmtLat = (v: number) => `${Math.abs(v).toFixed(2)}° ${v >= 0 ? "N" : "S"}`;
export const fmtLon = (v: number) => `${Math.abs(v).toFixed(2)}° ${v >= 0 ? "E" : "W"}`;
