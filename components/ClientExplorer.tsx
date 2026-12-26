"use client";
import dynamic from "next/dynamic";

/** The whole app depends on the current time and WebGL, so render it in the browser only. */
const Explorer = dynamic(() => import("./Explorer"), {
  ssr: false,
  loading: () => (
    <main className="grid h-svh place-items-center font-mono text-xs tracking-widest text-slate-400">
      <p>Starting ORBITAL…</p>
      <p className="absolute bottom-3">Made by Ullas!</p>
    </main>
  ),
});

export default function ClientExplorer() {
  return <Explorer />;
}
