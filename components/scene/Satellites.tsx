"use client";
/** All satellites as one GPU point cloud, plus picking and label placement. */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { categoryById, FEATURED } from "@/lib/categories";
import { ephemeris, GRAVITY, loadCatalog, positionOf, requestPositions } from "@/lib/ephemeris";
import { now, useStore } from "@/lib/store";
import { labelNodes, useHover } from "@/lib/ui-state";
import { pointFragment, pointVertex } from "./shaders";

const PICK_RADIUS_PX = 12;

/** True if the Earth sits between the camera and the point. */
function hidden(cam: THREE.Vector3, p: THREE.Vector3) {
  const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z;
  const t = -(cam.x * dx + cam.y * dy + cam.z * dz) / (dx * dx + dy * dy + dz * dz);
  if (t <= 0 || t >= 1) return false;
  return Math.hypot(cam.x + dx * t, cam.y + dy * t, cam.z + dz * t) < 0.998;
}

export function Satellites() {
  const catalog = useStore((s) => s.catalog);
  const enabled = useStore((s) => s.enabled);
  const selectedId = useStore((s) => s.selectedId);
  const { gl, camera, size } = useThree();

  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: pointVertex, fragmentShader: pointFragment, transparent: true, depthWrite: false,
    uniforms: { dt: { value: 0 }, gravity: { value: GRAVITY }, pixelRatio: { value: 1 } },
  }), []);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const n = catalog.length;
    for (const [name, width] of [["position", 3], ["velocity", 3], ["tint", 3], ["size", 1]] as const) {
      g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * width), width));
    }
    return g;
  }, [catalog]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => { if (catalog.length) loadCatalog(catalog); }, [catalog]);

  useEffect(() => {
    const tint = geometry.getAttribute("tint") as THREE.BufferAttribute;
    const sizes = geometry.getAttribute("size") as THREE.BufferAttribute;
    const color = new THREE.Color();
    catalog.forEach((s, i) => {
      color.set(categoryById(s.category).color);
      tint.setXYZ(i, color.r, color.g, color.b);
      const big = s.id === selectedId ? 15 : s.category === "stations" ? 8 : s.category === "starlink" ? 3.6 : 5;
      sizes.setX(i, enabled[s.category] || s.id === selectedId ? big : 0);
    });
    tint.needsUpdate = true;
    sizes.needsUpdate = true;
  }, [geometry, catalog, enabled, selectedId]);

  const scratch = useMemo(() => ({ p: new THREE.Vector3(), q: new THREE.Vector3(), seen: { version: -1, geometry: null as THREE.BufferGeometry | null } }), []);

  useFrame(() => {
    const time = now();
    requestPositions(time);
    const n = catalog.length;
    const ready = ephemeris.positions.length === n * 3 && n > 0;
    if (ready && (scratch.seen.version !== ephemeris.version || scratch.seen.geometry !== geometry)) {
      const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
      const vel = geometry.getAttribute("velocity") as THREE.BufferAttribute;
      // failed objects are parked at the Earth's centre, where depth testing hides them
      for (let i = 0; i < n * 3; i++) {
        const v = ephemeris.positions[i];
        (pos.array as Float32Array)[i] = Number.isNaN(v) ? 1e-3 : v;
        (vel.array as Float32Array)[i] = ephemeris.velocities[i];
      }
      pos.needsUpdate = vel.needsUpdate = true;
      scratch.seen = { version: ephemeris.version, geometry };
    }
    material.uniforms.dt.value = (time - ephemeris.time) / 1000;
    material.uniforms.pixelRatio.value = gl.getPixelRatio();

    // labels for well-known objects and the selection
    for (const [id, node] of labelNodes) {
      const s = catalog.find((c) => c.id === id);
      let show = false;
      if (s && ready && (enabled[s.category] || id === selectedId) && positionOf(s.index, time, scratch.p) && !hidden(camera.position, scratch.p)) {
        scratch.q.copy(scratch.p).project(camera);
        show = scratch.q.z < 1;
        node.style.transform = `translate(${((scratch.q.x + 1) / 2) * size.width}px, ${((1 - scratch.q.y) / 2) * size.height}px)`;
      }
      node.style.opacity = show ? "1" : "0";
      node.dataset.selected = String(id === selectedId);
    }
  });

  useEffect(() => {
    const el = gl.domElement;
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    let down: { x: number; y: number } | null = null;
    let frame = 0;

    const pick = (x: number, y: number) => {
      const rect = el.getBoundingClientRect();
      const { catalog, enabled } = useStore.getState();
      const time = now();
      let best: number | null = null, bestD = PICK_RADIUS_PX;
      for (const s of catalog) {
        if (!enabled[s.category] || !positionOf(s.index, time, p)) continue;
        q.copy(p).project(camera);
        if (q.z > 1) continue;
        const d = Math.hypot(((q.x + 1) / 2) * rect.width + rect.left - x, ((1 - q.y) / 2) * rect.height + rect.top - y);
        // stations win ties with their docked modules and vehicles
        const bias = FEATURED.some((f) => f.id === s.id) ? 4 : 0;
        if (d - bias < bestD && !hidden(camera.position, p)) { best = s.id; bestD = d - bias; }
      }
      return best;
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch" || down) { useHover.setState({ hover: null }); return; }
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const id = pick(e.clientX, e.clientY);
        el.style.cursor = id === null ? "grab" : "pointer";
        useHover.setState({ hover: id === null ? null : { id, x: e.clientX, y: e.clientY } });
      });
    };
    const press = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; useHover.setState({ hover: null }); };
    const release = (e: PointerEvent) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) {
        const id = pick(e.clientX, e.clientY);
        if (id !== null) useStore.getState().select(id);
      }
      down = null;
    };
    const leave = () => { cancelAnimationFrame(frame); useHover.setState({ hover: null }); };

    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", press);
    el.addEventListener("pointerup", release);
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", press);
      el.removeEventListener("pointerup", release);
      el.removeEventListener("pointerleave", leave);
    };
  }, [gl, camera]);

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />;
}
