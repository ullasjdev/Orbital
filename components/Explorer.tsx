"use client";
import dynamic from "next/dynamic";
import gsap from "gsap";
import Lenis from "lenis";
import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import { useStore } from "@/lib/store";
import { Analytics } from "./ui/Analytics";
import { InfoPanel } from "./ui/InfoPanel";
import { Labels, Tooltip } from "./ui/Overlay";
import { SearchPanel } from "./ui/SearchPanel";
import { Timeline } from "./ui/Timeline";
import { TopNav } from "./ui/TopNav";

const Globe = dynamic(() => import("./scene/Globe"), {
  ssr: false,
  loading: () => <p className="absolute inset-0 grid place-items-center font-mono text-xs text-slate-400">Loading Earth…</p>,
});

const REFRESH_MS = 30 * 60 * 1000; // the server still only downloads every 2 h

export default function Explorer() {
  const root = useRef<HTMLDivElement>(null);
  const lenis = useRef<Lenis | null>(null);
  const enabled = useStore((s) => s.enabled);
  const selected = useStore((s) => s.selectedId !== null);
  const [browse, setBrowse] = useState(false); // small screens

  useEffect(() => {
    const { load, groups } = useStore.getState();
    for (const c of CATEGORIES) if (enabled[c.id] && !groups[c.group]) load(c.group);
  }, [enabled]);

  useEffect(() => {
    const id = setInterval(() => {
      const { load, groups } = useStore.getState();
      Object.keys(groups).forEach(load);
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  useEffect(() => { if (selected) setBrowse(false); }, [selected]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    lenis.current = new Lenis({ autoRaf: true });
    const ctx = gsap.context(() => {
      gsap.from("[data-enter]", { opacity: 0, y: 12, duration: 0.8, stagger: 0.15, delay: 0.3, ease: "power2.out" });
    }, root);
    return () => { ctx.revert(); lenis.current?.destroy(); lenis.current = null; };
  }, []);

  const toAnalytics = () => {
    const target = document.getElementById("analytics")!;
    if (lenis.current) lenis.current.scrollTo(target);
    else target.scrollIntoView();
  };

  return (
    <main ref={root}>
      <section className="relative h-svh min-h-[560px] overflow-hidden">
        <Globe />
        <Labels />
        <Tooltip />
        <div className="pointer-events-none absolute inset-0">
          <TopNav onAnalytics={toAnalytics} />
          <div data-enter className={`panel pointer-events-auto absolute left-3 top-[4.25rem] z-10 w-[18.5rem] max-w-[calc(100%-1.5rem)] lg:bottom-36 lg:block ${browse ? "bottom-52 block" : "hidden"}`}>
            <SearchPanel />
          </div>
          <button className="btn pointer-events-auto absolute left-3 top-[4.25rem] z-20 lg:hidden" style={{ display: browse ? "none" : undefined }} onClick={() => setBrowse(true)}>Search &amp; filters</button>
          {browse && <button aria-label="Close search" className="btn pointer-events-auto absolute left-[16rem] top-[4.6rem] z-20 lg:hidden" onClick={() => setBrowse(false)}>✕</button>}
          {selected && (
            <div className="absolute bottom-52 right-3 top-1/2 z-10 w-[18rem] max-w-[calc(100%-1.5rem)] lg:bottom-36 lg:top-[4.25rem]">
              <InfoPanel />
            </div>
          )}
          <div className="absolute inset-x-3 bottom-7 z-10"><Timeline /></div>
          <footer className="absolute inset-x-0 bottom-1.5 text-center font-mono text-[11px] tracking-widest text-slate-300 [text-shadow:0_0_6px_#000]">Made by Ullas!</footer>
        </div>
      </section>
      <Analytics />
      <footer className="pb-6 text-center font-mono text-[11px] tracking-widest text-slate-400">Made by Ullas!</footer>
    </main>
  );
}
