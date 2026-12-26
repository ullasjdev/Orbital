"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import gsap from "gsap";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as Controls } from "three-stdlib";
import { positionOf } from "@/lib/ephemeris";
import { toScene } from "@/lib/orbit/frames";
import { sunDirection } from "@/lib/orbit/propagate";
import { now, useStore } from "@/lib/store";
import { controlsApi } from "@/lib/ui-state";

const UP = new THREE.Vector3(0, 1, 0);

/** Look at the day side, a little off-axis so the terminator is in frame. */
function homePosition(distance: number) {
  const sun = new THREE.Vector3(...toScene(sunDirection(new Date(now())))).setY(0).normalize();
  return sun.applyAxisAngle(UP, 0.85).setY(0.35).normalize().multiplyScalar(distance);
}

export function CameraRig() {
  const controls = useRef<Controls>(null);
  const { camera, size } = useThree();
  const selectedId = useStore((s) => s.selectedId);
  const follow = useStore((s) => s.follow);
  const flight = useRef({ t: 1, from: new THREE.Vector3(), pending: false });
  const last = useRef<THREE.Vector3 | null>(null);
  const home = Math.max(3.4, 2.9 / (size.width / size.height));

  useEffect(() => {
    camera.position.copy(homePosition(home * 2.4));
    const end = homePosition(home);
    const tween = gsap.to(camera.position, { x: end.x, y: end.y, z: end.z, duration: 2.6, ease: "power3.out" });
    controlsApi.resetView = () => {
      useStore.getState().select(null);
      const p = homePosition(home);
      gsap.to(camera.position, { x: p.x, y: p.y, z: p.z, duration: 1.2, ease: "power2.inOut" });
    };
    return () => { tween.kill(); };
    // intro runs once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    last.current = null;
    if (selectedId === null) return;
    gsap.killTweensOf(camera.position);
    const f = flight.current;
    f.pending = true;
    f.t = 0;
    f.from.copy(camera.position);
    const tween = gsap.to(f, { t: 1, duration: 1.6, ease: "power2.inOut" });
    return () => { tween.kill(); };
  }, [selectedId, camera]);

  const sat = useRef(new THREE.Vector3());
  useFrame(() => {
    if (selectedId === null) return;
    const s = useStore.getState().catalog.find((c) => c.id === selectedId);
    if (!s || !positionOf(s.index, now(), sat.current)) return;
    const r = sat.current.length();
    const dir = sat.current.clone().normalize();
    const f = flight.current;
    if (f.pending) {
      // the target keeps moving, so interpolate towards where it is this frame
      const q = new THREE.Quaternion().setFromUnitVectors(f.from.clone().normalize(), dir);
      const step = new THREE.Quaternion().slerp(q, f.t);
      const distance = THREE.MathUtils.lerp(f.from.length(), r + 1.1, f.t);
      camera.position.copy(f.from).normalize().applyQuaternion(step).multiplyScalar(distance);
      if (f.t >= 1) f.pending = false;
    } else if (follow && last.current) {
      camera.position.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(last.current, dir));
    }
    last.current = dir;
    controls.current?.update();
  });

  return <OrbitControls ref={controls} makeDefault enablePan={false} enableDamping dampingFactor={0.07}
    rotateSpeed={0.55} zoomSpeed={0.7} minDistance={1.2} maxDistance={20} />;
}
