"use client";
import { Canvas } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { Component, Suspense, useState, type ReactNode } from "react";
import { CameraRig } from "./CameraRig";
import { Earth } from "./Earth";
import { Satellites } from "./Satellites";
import { OrbitPath } from "./Trajectory";

export function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl2");
  } catch {
    return false;
  }
}

export function GlobeUnavailable({ reason }: { reason: string }) {
  return (
    <div role="alert" className="absolute inset-0 grid place-items-center p-6 text-center">
      <div className="max-w-sm">
        <p className="text-lg text-white">3D view unavailable</p>
        <p className="mt-2 text-sm text-slate-400">{reason} Search, live positions, the timeline and analytics still work.</p>
      </div>
    </div>
  );
}

class Boundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  render() {
    return this.state.error ? <GlobeUnavailable reason="The 3D scene failed to load." /> : this.props.children;
  }
}

export default function Globe() {
  const [supported] = useState(hasWebGL);
  const [lost, setLost] = useState(false);
  if (!supported) return <GlobeUnavailable reason="This browser does not support WebGL 2." />;
  return (
    <Boundary>
      <Canvas
        data-lenis-prevent
        className="!absolute inset-0"
        style={{ touchAction: "none" }}
        dpr={[1, 2]}
        flat
        camera={{ fov: 40, near: 0.01, far: 400, position: [0, 1, 8] }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); setLost(true); });
          gl.domElement.addEventListener("webglcontextrestored", () => setLost(false));
        }}
      >
        <color attach="background" args={["#02040a"]} />
        <Stars radius={120} depth={60} count={6000} factor={4} saturation={0} fade speed={0} />
        <Suspense fallback={null}>
          <Earth />
        </Suspense>
        <Satellites />
        <OrbitPath />
        <CameraRig />
      </Canvas>
      {lost && <GlobeUnavailable reason="The graphics context was lost. Reload the page if it does not recover." />}
    </Boundary>
  );
}
