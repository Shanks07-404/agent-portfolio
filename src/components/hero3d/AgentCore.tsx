"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard, Edges, Grid, Line, Text } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { INK, INK_SOFT, REDLINE, SHEET, signals } from "./signals";

const FONT = "/fonts/archivo-700.woff";
const HAND = "/fonts/architects-daughter.woff";

const RING_R = 3.5;
const STATIONS = [
  { name: "Monitor", angle: Math.PI * 0.75 },
  { name: "Analyze", angle: Math.PI * 0.25 },
  { name: "Plan", angle: -Math.PI * 0.25 },
  { name: "Execute", angle: -Math.PI * 0.75 },
] as const;
const LAYERS = ["execution cores", "tool registry", "memory"] as const;

const damp = THREE.MathUtils.damp;
const onRing = (a: number, r = RING_R, y = 0.02) => new THREE.Vector3(Math.cos(a) * r, y, -Math.sin(a) * r);

/** Flat ink-on-paper material: the scene is a drawing, not a render. */
function Paper({ color = SHEET }: { color?: string }) {
  return <meshBasicMaterial color={color} />;
}

function Body() {
  const pins = useMemo(() => {
    const out: [number, number][] = [];
    for (let i = 0; i < 8; i++) {
      const z = -1.33 + i * 0.38;
      out.push([-1.16, z], [1.16, z]);
    }
    return out;
  }, []);
  return (
    <group>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[2.2, 0.5, 3.2]} />
        <Paper />
        <Edges color={INK} lineWidth={1.4} />
      </mesh>
      {pins.map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x * 1.06, 0.14, z]}>
          <boxGeometry args={[0.16, 0.28, 0.14]} />
          <Paper />
          <Edges color={INK} lineWidth={1} />
        </mesh>
      ))}
    </group>
  );
}

/** Internal layers revealed when the lid lifts: each maps to a page section. */
function Layers() {
  const refs = useRef<THREE.Group[]>([]);
  useFrame((_, dt) => {
    const p = signals.progress;
    refs.current.forEach((g, i) => {
      if (!g) return;
      const target = 0.42 + p * (0.6 + i * 0.78);
      g.position.y = damp(g.position.y, target, 6, dt);
    });
  });
  return (
    <>
      {LAYERS.map((label, i) => (
        <group key={label} ref={(g) => { if (g) refs.current[i] = g; }} position={[0, 0.42, 0]}>
          <mesh>
            <boxGeometry args={[1.9 - i * 0.12, 0.07, 2.9 - i * 0.12]} />
            <Paper color={i === 0 ? "#eef1f8" : SHEET} />
            <Edges color={INK} lineWidth={1.1} />
          </mesh>
          <Text font={HAND} fontSize={0.24} color={i === 0 ? REDLINE : INK} position={[0, 0.04, 1.12 - i * 0.06]} rotation={[-Math.PI / 2, 0, 0]}>
            {label}
          </Text>
        </group>
      ))}
    </>
  );
}

/** Lid with the part number and the sensor eye that watches the visitor. */
function Lid() {
  const lid = useRef<THREE.Group>(null);
  const eye = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.2), []);
  const target = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }, dt) => {
    if (!lid.current || !eye.current) return;
    lid.current.position.y = damp(lid.current.position.y, 0.61 + signals.progress * 3.1, 6, dt);
    lid.current.rotation.x = damp(lid.current.rotation.x, -signals.progress * 0.35, 6, dt);

    let { x, y } = signals.ndc;
    if (signals.coarse && performance.now() - signals.lastMove > 1500) {
      // On touch, the eye roams on its own between taps.
      const t = clock.elapsedTime * 0.5;
      x = Math.sin(t) * 0.8;
      y = Math.cos(t * 1.3) * 0.5;
    }
    ray.setFromCamera(new THREE.Vector2(x, y), camera);
    if (ray.ray.intersectPlane(plane, target)) {
      eye.current.getWorldPosition(look.position);
      look.lookAt(target);
      const q = look.quaternion;
      const parentQ = eye.current.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
      eye.current.quaternion.slerp(parentQ.multiply(q), 1 - Math.exp(-8 * dt));
    }
  });

  return (
    <group ref={lid} position={[0, 0.61, 0]}>
      <mesh>
        <boxGeometry args={[2.24, 0.12, 3.24]} />
        <Paper />
        <Edges color={INK} lineWidth={1.4} />
      </mesh>
      <Text font={FONT} fontSize={0.42} color={INK} position={[0, 0.065, 0.85]} rotation={[-Math.PI / 2, 0, 0]}>
        VT-3
      </Text>
      <Text font={FONT} fontSize={0.13} color={INK_SOFT} position={[0, 0.065, 1.25]} rotation={[-Math.PI / 2, 0, 0]}>
        ML / AGENTIC AI ENGINE
      </Text>
      <mesh position={[-0.82, 0.065, -1.3]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.07, 24]} />
        <meshBasicMaterial color={INK} />
      </mesh>
      {/* sensor eye */}
      <mesh position={[0, 0.11, -0.35]}>
        <cylinderGeometry args={[0.36, 0.4, 0.1, 40]} />
        <Paper />
        <Edges color={INK} lineWidth={1.2} threshold={30} />
      </mesh>
      <group ref={eye} position={[0, 0.38, -0.35]}>
        <mesh>
          <sphereGeometry args={[0.27, 32, 16]} />
          <Paper color="#dfe4f0" />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.27, 0.012, 6, 48]} />
          <meshBasicMaterial color={INK} />
        </mesh>
        <mesh position={[0, 0, 0.255]}>
          <torusGeometry args={[0.16, 0.022, 8, 40]} />
          <meshBasicMaterial color={INK} />
        </mesh>
        <mesh position={[0, 0, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.08, 28]} />
          <meshBasicMaterial color={INK} />
        </mesh>
        <mesh position={[0, 0, 0.285]}>
          <circleGeometry args={[0.05, 16]} />
          <meshBasicMaterial color={REDLINE} />
        </mesh>
      </group>
    </group>
  );
}

/** The MAPE-K loop drawn on the plane, with packets circulating through it. */
function Loop() {
  const ring = useMemo(() => Array.from({ length: 129 }, (_, i) => onRing((i / 128) * Math.PI * 2)), []);
  const packetCount = signals.coarse ? 3 : 6;
  const packets = useRef<THREE.Mesh[]>([]);
  const angles = useRef(Array.from({ length: packetCount }, (_, i) => (i / packetCount) * Math.PI * 2));
  const stationMats = useRef<THREE.MeshBasicMaterial[]>([]);
  const flash = useRef([0, 0, 0, 0]);
  const pulse = useRef<THREE.Mesh>(null);
  const red = useMemo(() => new THREE.Color(REDLINE), []);
  const paper = useMemo(() => new THREE.Color(SHEET), []);

  useFrame(({ clock }, dt) => {
    // Agents move clockwise: Monitor -> Analyze -> Plan -> Execute.
    signals.velocity = damp(signals.velocity, 0, 2.5, dt);
    const speed = 0.45 + Math.min(signals.velocity, 4) * 0.9;
    angles.current.forEach((a, i) => {
      const prev = a;
      const next = a - speed * dt;
      angles.current[i] = next;
      const m = packets.current[i];
      if (m) {
        m.position.copy(onRing(next, RING_R, 0.08));
        m.rotation.y = next;
      }
      STATIONS.forEach((s, si) => {
        const norm = (v: number) => ((v % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const sa = norm(s.angle);
        const pa = norm(prev);
        const na = norm(next);
        if (pa >= sa && na < sa) flash.current[si] = 1;
      });
    });
    stationMats.current.forEach((mat, i) => {
      flash.current[i] = Math.max(0, flash.current[i] - dt * 2.2);
      mat.color.copy(paper).lerp(red, flash.current[i] * (i === 3 ? 1 : 0.35));
    });

    // Idle visitor: the core "thinks" with a slow expanding pulse.
    if (pulse.current) {
      const idle = performance.now() - signals.lastMove > 1200 ? 1 : 0;
      const t = (clock.elapsedTime * 0.6) % 1;
      pulse.current.scale.setScalar(1 + t * 0.9);
      (pulse.current.material as THREE.MeshBasicMaterial).opacity = damp(
        (pulse.current.material as THREE.MeshBasicMaterial).opacity,
        idle * (1 - t) * 0.3,
        8,
        dt,
      );
    }
  });

  return (
    <group>
      <Line points={ring} color={INK} lineWidth={1.6} />
      <mesh ref={pulse} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[1.95, 2.0, 96]} />
        <meshBasicMaterial color={INK} transparent opacity={0} />
      </mesh>
      {STATIONS.map((s, i) => {
        const p = onRing(s.angle);
        const label = onRing(s.angle, RING_R + 0.55);
        const from = onRing(s.angle, 1.55, 0.02);
        return (
          <group key={s.name}>
            <Line points={[from, onRing(s.angle, RING_R - 0.3)]} color={INK} lineWidth={1} dashed dashSize={0.12} gapSize={0.1} />
            <mesh position={[p.x, 0.12, p.z]} rotation={[0, s.angle, 0]}>
              <boxGeometry args={[0.42, 0.22, 0.42]} />
              <meshBasicMaterial ref={(m) => { if (m) stationMats.current[i] = m; }} color={SHEET} />
              <Edges color={INK} lineWidth={1.2} />
            </mesh>
            <Billboard position={[label.x, 0.45, label.z]}>
              <Text font={FONT} fontSize={0.26} color={i === 3 ? REDLINE : INK} outlineWidth={0.04} outlineColor="#e9ede6">
                {s.name}
              </Text>
            </Billboard>
          </group>
        );
      })}
      {Array.from({ length: packetCount }, (_, i) => (
        <mesh key={i} ref={(m) => { if (m) packets.current[i] = m; }}>
          <boxGeometry args={[0.16, 0.1, 0.1]} />
          <meshBasicMaterial color={INK} />
        </mesh>
      ))}
    </group>
  );
}

/** Keeps the whole loop in frame at any aspect, drifts with the pointer, rises as the lid opens. */
function Rig() {
  const dir = useMemo(() => new THREE.Vector3(0.55, 0.6, 0.78).normalize(), []);
  const goalRef = useRef(new THREE.Vector3());
  useFrame(({ camera, size }, dt) => {
    const goal = goalRef.current;
    const { x, y } = signals.ndc;
    const p = signals.progress;
    const aspect = size.width / Math.max(1, size.height);
    // Loop + labels span ~8.6 units; fit that width (fov 32) with a little air.
    const fitW = 10.2 / (2 * Math.tan(THREE.MathUtils.degToRad(16)) * aspect);
    const fitH = 7.8 / (2 * Math.tan(THREE.MathUtils.degToRad(16)));
    const dist = Math.max(fitW, fitH) * (1 - p * 0.12);
    const cx = THREE.MathUtils.clamp(x, -1.5, 1.5);
    const cy = THREE.MathUtils.clamp(y, -1.5, 1.5);
    goal.copy(dir).multiplyScalar(dist).add(new THREE.Vector3(cx * 0.45, cy * 0.3 + p * 2.2, 0));
    camera.position.x = damp(camera.position.x, goal.x, 3, dt);
    camera.position.y = damp(camera.position.y, goal.y, 3, dt);
    camera.position.z = damp(camera.position.z, goal.z, 3, dt);
    camera.lookAt(0, 0.15 + p * 1.5, 0);
  });
  return null;
}

export default function AgentCore({ active }: { active: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    signals.coarse = matchMedia("(pointer: coarse)").matches;
    let lastX = 0;
    let lastY = 0;
    let lastT = performance.now();
    const onMove = (e: PointerEvent) => {
      const r = wrap.current?.getBoundingClientRect();
      if (!r) return;
      const x = ((e.clientX - r.left) / r.width) * 2 - 1;
      const y = -(((e.clientY - r.top) / r.height) * 2 - 1);
      const now = performance.now();
      const dt = Math.max(1, now - lastT) / 1000;
      const v = Math.hypot(x - lastX, y - lastY) / dt;
      signals.velocity = Math.max(signals.velocity, Math.min(v, 6));
      signals.ndc.x = x;
      signals.ndc.y = y;
      signals.lastMove = now;
      lastX = x;
      lastY = y;
      lastT = now;
    };
    const hero = document.querySelector<HTMLElement>("[data-hero]");
    const pinned = matchMedia("(min-width: 1024px)");
    const onScroll = () => {
      const h = window.innerHeight;
      const r = hero?.getBoundingClientRect();
      if (!r) return;
      // Desktop: progress spans the pinned distance. Mobile: the first 60% of a screen.
      const span = pinned.matches ? Math.max(1, r.height - h) : h * 0.6;
      signals.progress = THREE.MathUtils.clamp(-r.top / span, 0, 1);
    };
    onScroll();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        frameloop={active ? "always" : "never"}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
        camera={{ fov: 32, position: [8, 9, 11], near: 0.1, far: 80 }}
        aria-hidden
      >
        <Rig />
        <Grid
          args={[30, 30]}
          cellSize={0.5}
          cellThickness={0.6}
          cellColor="#b9c1d6"
          sectionSize={2.5}
          sectionThickness={1}
          sectionColor="#8f99c4"
          fadeDistance={22}
          fadeStrength={1.6}
          infiniteGrid
        />
        <Loop />
        <Body />
        <Layers />
        <Lid />
      </Canvas>
    </div>
  );
}
