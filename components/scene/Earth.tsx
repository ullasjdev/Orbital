"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gstime } from "@/lib/orbit/sat";
import { POLAR_RATIO, toScene } from "@/lib/orbit/frames";
import { sunDirection } from "@/lib/orbit/propagate";
import { now } from "@/lib/store";
import { atmosphereFragment, cloudFragment, earthFragment, surfaceVertex } from "./shaders";
import { GroundTrack } from "./Trajectory";

const URLS = ["/textures/day.jpg", "/textures/night.jpg", "/textures/clouds.jpg", "/textures/water.png", "/textures/topology.png"];

export function Earth() {
  const [day, night, cloud, water, topo] = useTexture(URLS);
  const gl = useThree((s) => s.gl);
  const spin = useRef<THREE.Group>(null);

  const uniforms = useMemo(() => ({
    dayMap: { value: day }, nightMap: { value: night }, cloudMap: { value: cloud },
    waterMap: { value: water }, topoMap: { value: topo },
    sunDir: { value: new THREE.Vector3(1, 0, 0) }, cloudShift: { value: 0 },
  }), [day, night, cloud, water, topo]);

  useEffect(() => {
    const aniso = gl.capabilities.getMaxAnisotropy();
    for (const t of [day, night, cloud, water, topo]) {
      t.anisotropy = aniso;
      t.wrapS = THREE.RepeatWrapping;
      t.colorSpace = t === day || t === night ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.needsUpdate = true;
    }
  }, [day, night, cloud, water, topo, gl]);

  useFrame(() => {
    const date = new Date(now());
    if (spin.current) spin.current.rotation.y = gstime(date);
    const s = sunDirection(date);
    uniforms.sunDir.value.set(...toScene(s)).normalize();
  });

  return (
    <>
      <group ref={spin}>
        <mesh scale={[1, POLAR_RATIO, 1]}>
          <sphereGeometry args={[1, 128, 96]} />
          <shaderMaterial vertexShader={surfaceVertex} fragmentShader={earthFragment} uniforms={uniforms} />
        </mesh>
        <mesh scale={[1.004, 1.004 * POLAR_RATIO, 1.004]} renderOrder={1}>
          <sphereGeometry args={[1, 128, 96]} />
          <shaderMaterial vertexShader={surfaceVertex} fragmentShader={cloudFragment} uniforms={uniforms} transparent depthWrite={false} />
        </mesh>
        <GroundTrack />
      </group>
      <mesh renderOrder={2}>
        <sphereGeometry args={[1.045, 96, 64]} />
        <shaderMaterial vertexShader={surfaceVertex} fragmentShader={atmosphereFragment} uniforms={uniforms}
          side={THREE.BackSide} transparent depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </>
  );
}
