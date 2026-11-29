"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Edges, Line, Text } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { vt3 } from "./state";

const INK = "#1e2a78";
const INK_SOFT = "#46508e";
const SHEET = "#f4f6f1";
const PLATE = "#e3e8f4";
const WHITE = "#fbfcfa";
const REDLINE = "#c4122f";
const HAND = "/fonts/architects-daughter.woff";

const damp = THREE.MathUtils.damp;

function Part({
  geo,
  position,
  rotation,
  color = SHEET,
  edge = 1.6,
}: {
  geo: React.ReactNode;
  position?: [number, number, number];
  rotation?: [number, number, number];
  color?: string;
  edge?: number | null;
}) {
  return (
    <mesh position={position} rotation={rotation}>
      {geo}
      <meshBasicMaterial color={color} />
      {edge ? <Edges color={INK} lineWidth={edge} threshold={25} /> : null}
    </mesh>
  );
}

const BROW_ANGLE: Record<string, [number, number]> = {
  idle: [0, 0],
  listening: [0.12, -0.12],
  thinking: [-0.18, 0.22],
  talking: [0.06, -0.06],
};

function Eye({ x, lid }: { x: number; lid: React.RefObject<THREE.Mesh[]> }) {
  const pupil = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!pupil.current) return;
    const g = vt3.mode === "thinking" ? { x: -0.7, y: 0.9 } : { x: vt3.gaze.x, y: vt3.gaze.y };
    pupil.current.position.x = damp(pupil.current.position.x, THREE.MathUtils.clamp(g.x, -1.2, 1.2) * 0.12, 10, dt);
    pupil.current.position.y = damp(pupil.current.position.y, THREE.MathUtils.clamp(g.y, -1.2, 1.2) * 0.1, 10, dt);
  });
  return (
    <group position={[x, 0.12, 0]}>
      <Part geo={<cylinderGeometry args={[0.36, 0.36, 0.16, 40]} />} position={[0, 0, 1.02]} rotation={[Math.PI / 2, 0, 0]} />
      <mesh position={[0, 0, 1.105]}>
        <circleGeometry args={[0.3, 40]} />
        <meshBasicMaterial color={WHITE} />
      </mesh>
      <group ref={pupil} position={[0, 0, 1.11]}>
        <mesh>
          <circleGeometry args={[0.14, 32]} />
          <meshBasicMaterial color={INK} />
        </mesh>
        <mesh position={[0.05, 0.05, 0.002]}>
          <circleGeometry args={[0.04, 16]} />
          <meshBasicMaterial color={REDLINE} />
        </mesh>
      </group>
      <mesh
        ref={(m) => {
          if (m && lid.current && !lid.current.includes(m)) lid.current.push(m);
        }}
        position={[0, 0.33, 1.12]}
        scale={[1, 0.001, 1]}
      >
        <planeGeometry args={[0.8, 0.66]} />
        <meshBasicMaterial color={PLATE} />
      </mesh>
    </group>
  );
}

function Head() {
  const root = useRef<THREE.Group>(null);
  const lids = useRef<THREE.Mesh[]>([]);
  const brows = useRef<THREE.Mesh[]>([]);
  const bars = useRef<THREE.Mesh[]>([]);
  const lamp = useRef<THREE.MeshBasicMaterial>(null);
  const dots = useRef<THREE.Group>(null);
  const blink = useRef({ next: 2, t: 0 });
  const red = useMemo(() => new THREE.Color(REDLINE), []);
  const dim = useMemo(() => new THREE.Color("#7d1424"), []);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const g = root.current;
    if (!g) return;

    // Head follows the visitor, a little more when listening.
    const k = vt3.mode === "listening" ? 0.42 : 0.3;
    const gx = THREE.MathUtils.clamp(vt3.gaze.x, -1.4, 1.4);
    const gy = THREE.MathUtils.clamp(vt3.gaze.y, -1.4, 1.4);
    const auto = vt3.coarse && performance.now() - vt3.lastMove > 2000;
    const tx = auto ? Math.sin(t * 0.6) * 0.5 : gx;
    const ty = auto ? Math.cos(t * 0.45) * 0.3 : gy;
    g.rotation.y = damp(g.rotation.y, tx * k, 4, dt);
    g.rotation.x = damp(g.rotation.x, -ty * 0.18 + (vt3.mode === "thinking" ? -0.08 : 0), 4, dt);
    g.rotation.z = damp(g.rotation.z, vt3.mode === "listening" ? -tx * 0.06 : 0, 3, dt);
    g.position.y = Math.sin(t * 1.4) * 0.04;

    // Blink every few seconds.
    const b = blink.current;
    b.t += dt;
    if (b.t > b.next) {
      b.t = 0;
      b.next = 2.5 + Math.random() * 3;
    }
    const lidAmt = b.t < 0.16 ? Math.sin((b.t / 0.16) * Math.PI) : 0;
    lids.current.forEach((m) => {
      m.scale.y = Math.max(0.001, lidAmt);
      m.position.y = 0.33 - (0.66 * lidAmt) / 2;
    });

    const [bl, br] = BROW_ANGLE[vt3.mode] ?? [0, 0];
    const lift = vt3.mode === "listening" ? 0.06 : 0;
    if (brows.current[0]) {
      brows.current[0].rotation.z = damp(brows.current[0].rotation.z, bl, 8, dt);
      brows.current[0].position.y = damp(brows.current[0].position.y, 0.66 + lift, 8, dt);
    }
    if (brows.current[1]) {
      brows.current[1].rotation.z = damp(brows.current[1].rotation.z, br, 8, dt);
      brows.current[1].position.y = damp(brows.current[1].position.y, 0.66 + lift, 8, dt);
    }

    bars.current.forEach((m, i) => {
      const talk = vt3.mode === "talking" ? 0.55 + 0.55 * Math.abs(Math.sin(t * 13 + i * 1.7)) : 0.4;
      m.scale.y = damp(m.scale.y, talk, 18, dt);
    });

    if (lamp.current) {
      const rate = vt3.mode === "thinking" ? 6 : 1.2;
      lamp.current.color.copy(Math.sin(t * rate * Math.PI) > -0.4 ? red : dim);
    }
    if (dots.current) {
      const on = vt3.mode === "thinking" ? 1 : 0;
      dots.current.scale.setScalar(damp(dots.current.scale.x, on, 10, dt) || 0.0001);
      dots.current.children.forEach((c, i) => (c.position.y = 0.08 * Math.max(0, Math.sin(t * 6 - i * 0.8))));
    }
  });

  const rivets: [number, number][] = [
    [-1.2, 0.98],
    [1.2, 0.98],
    [-1.2, -0.98],
    [1.2, -0.98],
  ];

  return (
    <group ref={root}>
      {/* skull */}
      <Part geo={<boxGeometry args={[2.72, 2.24, 1.9]} />} edge={2.2} />
      <Part geo={<boxGeometry args={[2.16, 1.62, 0.08]} />} position={[0, 0, 0.97]} color={PLATE} edge={1.4} />
      {rivets.map(([x, y]) => (
        <Part key={`${x}${y}`} geo={<cylinderGeometry args={[0.05, 0.05, 0.04, 12]} />} position={[x, y, 0.96]} rotation={[Math.PI / 2, 0, 0]} color={INK} edge={null} />
      ))}

      <Eye x={-0.5} lid={lids} />
      <Eye x={0.5} lid={lids} />

      {[-0.5, 0.5].map((x, i) => (
        <mesh key={x} ref={(m) => { if (m) brows.current[i] = m; }} position={[x, 0.66, 1.06]}>
          <boxGeometry args={[0.52, 0.08, 0.06]} />
          <meshBasicMaterial color={INK} />
        </mesh>
      ))}

      {/* voice grille */}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} ref={(m) => { if (m) bars.current[i] = m; }} position={[-0.36 + i * 0.18, -0.46, 1.04]} scale={[1, 0.4, 1]}>
          <boxGeometry args={[0.09, 0.26, 0.05]} />
          <meshBasicMaterial color={INK} />
        </mesh>
      ))}

      {/* ears */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 1.46, 0.05, 0]}>
          <Part geo={<cylinderGeometry args={[0.24, 0.24, 0.2, 32]} />} rotation={[0, 0, Math.PI / 2]} />
          <Part geo={<boxGeometry args={[0.06, 0.3, 0.06]} />} position={[s * 0.12, 0, 0]} color={INK} edge={null} />
        </group>
      ))}

      {/* antenna */}
      <Part geo={<cylinderGeometry args={[0.035, 0.035, 0.6, 12]} />} position={[0, 1.42, 0]} edge={null} color={INK} />
      <mesh position={[0, 1.78, 0]}>
        <sphereGeometry args={[0.13, 24, 16]} />
        <meshBasicMaterial ref={lamp} color={REDLINE} />
      </mesh>
      <group ref={dots} position={[0.55, 1.55, 0.4]} scale={0.0001}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[i * 0.18, 0, 0]}>
            <sphereGeometry args={[0.05, 12, 8]} />
            <meshBasicMaterial color={INK} />
          </mesh>
        ))}
      </group>

      {/* neck and shoulders */}
      <Part geo={<cylinderGeometry args={[0.32, 0.36, 0.34, 32]} />} position={[0, -1.29, 0]} />
      <Part geo={<boxGeometry args={[2.3, 0.22, 1.2]} />} position={[0, -1.56, 0]} />

      {/* drafting annotations, drawn in hand */}
      <group>
        <Line points={[[-1.78, -1.12, 0], [-1.78, 1.12, 0]]} color={INK_SOFT} lineWidth={1} />
        <Line points={[[-1.86, 1.12, 0], [-1.7, 1.12, 0]]} color={INK_SOFT} lineWidth={1} />
        <Line points={[[-1.86, -1.12, 0], [-1.7, -1.12, 0]]} color={INK_SOFT} lineWidth={1} />
        <Text font={HAND} fontSize={0.16} color={INK_SOFT} position={[-1.98, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          2.24
        </Text>
        <Line points={[[0.78, 0.3, 1.1], [1.75, 0.95, 0.6]]} color={INK_SOFT} lineWidth={1} />
        <Text font={HAND} fontSize={0.16} color={INK_SOFT} anchorX="left" position={[1.8, 0.97, 0.6]}>
          Ø0.72 optic
        </Text>
        <Line points={[[0.12, 1.8, 0], [1.2, 2.05, 0]]} color={REDLINE} lineWidth={1} />
        <Text font={HAND} fontSize={0.16} color={REDLINE} anchorX="left" position={[1.25, 2.06, 0]}>
          status lamp
        </Text>
        <Line points={[[0.42, -0.5, 1.06], [1.75, -0.75, 0.6]]} color={INK_SOFT} lineWidth={1} />
        <Text font={HAND} fontSize={0.16} color={INK_SOFT} anchorX="left" position={[1.8, -0.75, 0.6]}>
          voice grille
        </Text>
      </group>
    </group>
  );
}

export default function AgentHead({ active }: { active: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    vt3.coarse = matchMedia("(pointer: coarse)").matches;
    const onMove = (e: PointerEvent) => {
      const r = wrap.current?.getBoundingClientRect();
      if (!r) return;
      vt3.gaze.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      vt3.gaze.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
      vt3.lastMove = performance.now();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        frameloop={active ? "always" : "never"}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
        camera={{ fov: 30, position: [0.5, 0.5, 11.5], near: 0.1, far: 60 }}
        onCreated={({ camera }) => camera.lookAt(0.25, 0.2, 0)}
        aria-hidden
      >
        <Head />
      </Canvas>
    </div>
  );
}
