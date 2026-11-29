"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { assistant } from "./assistant";
import { orbFx } from "./fx";

/*
  The VT-3 orb. At rest: a wireframe energy core inside a sphere of points.
  When a module opens, the point-sphere unfolds into a flat matrix, centre
  first, each point arcing toward the viewer on the way; when it closes the
  matrix folds back into the sphere.
*/

const COLS = 26;
const ROWS = 16;
const N = COLS * ROWS;
const GRID_W = 5.0;
const GRID_H = 3.1;

// Built once at module scope and deformed in place every frame.
const WIRE = new THREE.IcosahedronGeometry(1, 3);
const WIRE_BASE = Float32Array.from(WIRE.attributes.position.array as Float32Array);

const SPHERE = new Float32Array(N * 3);
const GRID = new Float32Array(N * 3);
const DELAY = new Float32Array(N);
(() => {
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    SPHERE.set([Math.cos(th) * r * 1.15, y * 1.15, Math.sin(th) * r * 1.15], i * 3);
  }
  // Sort sphere points by height so they land in rows that roughly match.
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const i = row * COLS + col;
      const gx = (col / (COLS - 1) - 0.5) * GRID_W;
      const gy = (0.5 - row / (ROWS - 1)) * GRID_H;
      GRID.set([gx, gy, 0], i * 3);
      DELAY[i] = Math.min(1, Math.hypot(gx / (GRID_W / 2), gy / (GRID_H / 2)) / Math.SQRT2) * 0.45;
    }
  }
})();

const POINTS = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(SPHERE), 3));
  return g;
})();

// Lattice lines share the points' position buffer.
const LATTICE = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", POINTS.attributes.position);
  const idx: number[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (c < COLS - 1) idx.push(i, i + 1);
      if (r < ROWS - 1) idx.push(i, i + COLS);
    }
  g.setIndex(idx);
  return g;
})();

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function Scene() {
  const wire = useRef<THREE.Mesh>(null);
  const wireMat = useRef<THREE.MeshBasicMaterial>(null);
  const core = useRef<THREE.Mesh>(null);
  const shell = useRef<THREE.Mesh>(null);
  const cloud = useRef<THREE.Points>(null);
  const latticeMat = useRef<THREE.LineBasicMaterial>(null);
  const flash = useRef<THREE.Mesh>(null);
  const flashMat = useRef<THREE.MeshBasicMaterial>(null);
  const amp = useRef(0);
  const morph = useRef(orbFx.open ? 1 : 0);

  useFrame(({ clock, pointer }, dt) => {
    const t = clock.elapsedTime;

    // Voice: the wire core shivers while VT-3 speaks.
    amp.current = THREE.MathUtils.damp(amp.current, assistant.get().speaking ? 1 : 0.15, 6, dt);
    const wp = WIRE.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < wp.count; i++) {
      const x = WIRE_BASE[i * 3];
      const y = WIRE_BASE[i * 3 + 1];
      const z = WIRE_BASE[i * 3 + 2];
      const n = Math.sin(x * 4 + t * 3) * Math.cos(y * 5 - t * 2.4) * Math.sin(z * 3 + t * 1.7);
      const s = 1 + n * 0.12 * amp.current + Math.sin(t * 1.6) * 0.015;
      wp.setXYZ(i, x * s, y * s, z * s);
    }
    wp.needsUpdate = true;

    // Matrix: unfold when a module is open, fold back when it closes.
    const target = orbFx.open ? 1 : 0;
    morph.current += Math.sign(target - morph.current) * Math.min(Math.abs(target - morph.current), dt * 2.4);
    const m = morph.current;
    const pp = POINTS.attributes.position as THREE.BufferAttribute;
    const spin = t * 0.35;
    const cs = Math.cos(spin);
    const sn = Math.sin(spin);
    for (let i = 0; i < N; i++) {
      const k = ease(THREE.MathUtils.clamp((m * 1.45 - DELAY[i]) / 1, 0, 1));
      // rotate the sphere state so it reads as a living globe
      const sx = SPHERE[i * 3] * cs - SPHERE[i * 3 + 2] * sn;
      const sy = SPHERE[i * 3 + 1];
      const sz = SPHERE[i * 3] * sn + SPHERE[i * 3 + 2] * cs;
      const arc = Math.sin(k * Math.PI) * 1.1;
      const wave = m > 0.98 ? Math.sin(t * 2 + GRID[i * 3] * 1.3 + GRID[i * 3 + 1]) * 0.05 : 0;
      pp.setXYZ(i, sx + (GRID[i * 3] - sx) * k, sy + (GRID[i * 3 + 1] - sy) * k, sz + (GRID[i * 3 + 2] - sz) * k + arc + wave);
    }
    pp.needsUpdate = true;

    if (wire.current && wireMat.current) {
      wire.current.rotation.y = t * 0.25 + pointer.x * 0.4;
      wire.current.rotation.x = Math.sin(t * 0.3) * 0.2 - pointer.y * 0.3;
      wire.current.scale.setScalar(1 - m * 0.65);
      wireMat.current.opacity = 0.7 * (1 - m * 0.8);
    }
    if (core.current) core.current.scale.setScalar(Math.max(0.001, 1 - m * 0.7));
    if (shell.current) shell.current.scale.setScalar((1.02 + amp.current * 0.08) * (1 - m * 0.6));
    if (latticeMat.current) latticeMat.current.opacity = Math.max(0, (m - 0.55) / 0.45) * 0.38;
    if (cloud.current) cloud.current.rotation.z = (1 - m) * Math.sin(t * 0.2) * 0.2;

    // Flash ring on every open/close.
    if (flash.current && flashMat.current) {
      const since = (performance.now() - orbFx.changedAt) / 1000;
      const f = THREE.MathUtils.clamp(since / 0.7, 0, 1);
      flash.current.scale.setScalar(0.4 + f * 3.2);
      flashMat.current.opacity = orbFx.changedAt ? (1 - f) * 0.9 : 0;
    }
  });

  const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } as const;

  return (
    <group>
      <mesh ref={wire} geometry={WIRE}>
        <meshBasicMaterial ref={wireMat} color="#7fdcff" wireframe opacity={0.7} {...additive} />
      </mesh>
      <mesh ref={shell}>
        <sphereGeometry args={[0.62, 32, 16]} />
        <meshBasicMaterial color="#7fdcff" opacity={0.22} {...additive} />
      </mesh>
      <mesh ref={core}>
        <sphereGeometry args={[0.3, 24, 12]} />
        <meshBasicMaterial color="#d9f6ff" opacity={0.85} {...additive} />
      </mesh>
      <points ref={cloud} geometry={POINTS}>
        <pointsMaterial color="#9fe6ff" size={0.045} opacity={0.9} {...additive} />
      </points>
      <lineSegments geometry={LATTICE}>
        <lineBasicMaterial ref={latticeMat} color="#7fdcff" opacity={0} {...additive} />
      </lineSegments>
      <mesh ref={flash}>
        <ringGeometry args={[0.96, 1, 96]} />
        <meshBasicMaterial ref={flashMat} color="#c9f1ff" opacity={0} {...additive} />
      </mesh>
    </group>
  );
}

export default function Orb() {
  return (
    <Canvas dpr={[1, 1.5]} gl={{ alpha: true, antialias: true, powerPreference: "low-power" }} camera={{ position: [0, 0, 7.2], fov: 40 }} aria-hidden>
      <Scene />
    </Canvas>
  );
}
