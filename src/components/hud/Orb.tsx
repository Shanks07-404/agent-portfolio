"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { assistant } from "./assistant";

// Geometry lives at module scope: built once, deformed in place every frame.
const GEO = new THREE.IcosahedronGeometry(1, 3);
const BASE = Float32Array.from(GEO.attributes.position.array as Float32Array);
const CLOUD = (() => {
  const g = new THREE.BufferGeometry();
  const n = 160;
  const arr = new Float32Array(n * 3);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < n; i++) {
    const r = 1.25 + rnd() * 0.35;
    const th = rnd() * Math.PI * 2;
    const ph = Math.acos(2 * rnd() - 1);
    arr.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph)], i * 3);
  }
  g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  return g;
})();

/** A wireframe energy core that breathes, and shivers when VT-3 speaks. */
function Core() {
  const lines = useRef<THREE.Mesh>(null);
  const pts = useRef<THREE.Points>(null);
  const shell = useRef<THREE.Mesh>(null);
  const amp = useRef(0);

  useFrame(({ clock, pointer }, dt) => {
    const t = clock.elapsedTime;
    const target = assistant.get().speaking ? 1 : 0.15;
    amp.current = THREE.MathUtils.damp(amp.current, target, 6, dt);
    const pos = GEO.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = BASE[i * 3];
      const y = BASE[i * 3 + 1];
      const z = BASE[i * 3 + 2];
      const n = Math.sin(x * 4 + t * 3) * Math.cos(y * 5 - t * 2.4) * Math.sin(z * 3 + t * 1.7);
      const s = 1 + n * 0.12 * amp.current + Math.sin(t * 1.6) * 0.015;
      pos.setXYZ(i, x * s, y * s, z * s);
    }
    pos.needsUpdate = true;
    if (lines.current) {
      lines.current.rotation.y = t * 0.25 + pointer.x * 0.4;
      lines.current.rotation.x = Math.sin(t * 0.3) * 0.2 - pointer.y * 0.3;
    }
    if (pts.current) {
      pts.current.rotation.y = -t * 0.4;
      pts.current.rotation.z = t * 0.15;
    }
    if (shell.current) shell.current.scale.setScalar(1.02 + amp.current * 0.08);
  });


  return (
    <group>
      <mesh ref={lines} geometry={GEO}>
        <meshBasicMaterial color="#7fdcff" wireframe transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={shell}>
        <sphereGeometry args={[0.62, 32, 16]} />
        <meshBasicMaterial color="#7fdcff" transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.3, 24, 12]} />
        <meshBasicMaterial color="#d9f6ff" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <points ref={pts} geometry={CLOUD}>
        <pointsMaterial color="#9fe6ff" size={0.035} transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} />
      </points>
    </group>
  );
}

export default function Orb() {
  return (
    <Canvas dpr={[1, 1.5]} gl={{ alpha: true, antialias: true, powerPreference: "low-power" }} camera={{ position: [0, 0, 3.6], fov: 40 }} aria-hidden>
      <Core />
    </Canvas>
  );
}
