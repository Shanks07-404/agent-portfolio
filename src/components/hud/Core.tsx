"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useSpeaking } from "./assistant";
import { MODULES } from "./modules";
import { orbFx } from "./fx";

const Orb = dynamic(() => import("./Orb"), { ssr: false });

const C = 300;
const ticks = Array.from({ length: 120 }, (_, i) => i * 3);

function polar(r: number, deg: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
}

function arc(r: number, from: number, to: number) {
  const [x1, y1] = polar(r, from);
  const [x2, y2] = polar(r, to);
  return `M ${x1} ${y1} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

function webgl() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function Layer({ spin, children }: { spin: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 600 600" className={`absolute inset-0 h-full w-full will-change-transform ${spin}`}>
      {children}
    </svg>
  );
}

/** Node angles around the outer ring, one per module. */
const NODE_ANGLES = [-60, -20, 20, 60, 120];

export function Core() {
  const speaking = useSpeaking();
  const path = usePathname();
  const [orb, setOrb] = useState(false);

  // Tell the orb whether a module is open: it unfolds into a matrix.
  useEffect(() => {
    const open = MODULES.some((m) => path === m.href);
    if (open !== orbFx.open) {
      orbFx.open = open;
      orbFx.changedAt = performance.now();
    }
  }, [path]);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !webgl()) return;
    const events = ["pointermove", "pointerdown", "scroll", "touchstart", "keydown", "wheel"] as const;
    const start = () => {
      events.forEach((e) => window.removeEventListener(e, start));
      setOrb(true);
    };
    events.forEach((e) => window.addEventListener(e, start, { passive: true, once: true }));
    const warm = () => {
      if (!matchMedia("(pointer: coarse)").matches) void import("./Orb");
    };
    const id = typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(warm, { timeout: 3000 }) : setTimeout(warm, 2000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, start));
      if (typeof window.cancelIdleCallback === "function" && typeof id === "number") window.cancelIdleCallback(id);
    };
  }, []);

  return (
    <div className="relative aspect-square w-full" data-speaking={speaking} data-core data-open={MODULES.some((m) => path === m.href)}>
      {/* Each rotating ring is its own HTML-level layer so the compositor spins it, not the main thread. */}
      <div className="core-glow absolute inset-0 text-holo" aria-hidden>
        <Layer spin="spin-slow">
          {ticks.map((d) => {
            const long = d % 30 === 0;
            const [x1, y1] = polar(long ? 262 : 268, d);
            const [x2, y2] = polar(276, d);
            return <line key={d} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeOpacity={long ? 0.9 : 0.35} strokeWidth={long ? 2 : 1} />;
          })}
        </Layer>
        <Layer spin="spin-ccw">
          <circle cx={C} cy={C} r={248} fill="none" stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.5} strokeDasharray="60 14 6 14" />
        </Layer>
        <Layer spin="spin-cw">
          <path d={arc(226, 10, 95)} fill="none" stroke="currentColor" strokeWidth={7} strokeOpacity={0.85} />
          <path d={arc(226, 130, 160)} fill="none" stroke="currentColor" strokeWidth={7} strokeOpacity={0.45} />
          <path d={arc(226, 200, 300)} fill="none" stroke="currentColor" strokeWidth={7} strokeOpacity={0.85} />
          <path d={arc(226, 318, 332)} fill="none" stroke="var(--amber)" strokeWidth={7} />
        </Layer>
        <Layer spin="spin-slow">
          <defs>
            <path id="label-path" d={arc(196, -170, 170)} />
          </defs>
          <text className="hud" fontSize={11} fill="currentColor" fillOpacity={0.7} letterSpacing={4}>
            <textPath href="#label-path" startOffset="0">
              VT-3 · PERSONAL AGENT OF VRUSHANK TIPNIS · ML · AGENTS · RESEARCH · ONLINE
            </textPath>
          </text>
        </Layer>
        <Layer spin="spin-fast">
          <circle cx={C} cy={C} r={168} fill="none" stroke="currentColor" strokeOpacity={0.7} strokeWidth={2} strokeDasharray="2 7" />
          <path d={arc(156, 0, 40)} fill="none" stroke="currentColor" strokeWidth={2} />
          <path d={arc(156, 180, 220)} fill="none" stroke="currentColor" strokeWidth={2} />
        </Layer>
        <Layer spin="pulse-ring">
          <circle cx={C} cy={C} r={140} fill="none" stroke="currentColor" strokeWidth={1.5} />
        </Layer>

        {/* static parts */}
        <svg viewBox="0 0 600 600" className="absolute inset-0 h-full w-full">
          <defs>
            <radialGradient id="core-fill">
              <stop offset="0%" stopColor="rgba(127,220,255,0.28)" />
              <stop offset="60%" stopColor="rgba(127,220,255,0.06)" />
              <stop offset="100%" stopColor="rgba(127,220,255,0)" />
            </radialGradient>
          </defs>
          <circle cx={C} cy={C} r={282} fill="none" stroke="currentColor" strokeOpacity={0.2} />
          <circle cx={C} cy={C} r={140} fill="url(#core-fill)" stroke="currentColor" strokeOpacity={0.6} />
          <g opacity={orb ? 0 : 1} style={{ transition: "opacity 600ms" }}>
            <circle cx={C} cy={C} r={70} fill="none" stroke="currentColor" strokeWidth={1.5} />
            <circle cx={C} cy={C} r={46} fill="rgba(127,220,255,0.18)" stroke="currentColor" strokeWidth={2} />
            {Array.from({ length: 12 }, (_, i) => {
              const [x1, y1] = polar(52, i * 30);
              const [x2, y2] = polar(66, i * 30);
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth={2} />;
            })}
          </g>
          {NODE_ANGLES.map((d) => {
            const [x1, y1] = polar(284, d);
            const [x2, y2] = polar(300, d);
            return <line key={d} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeOpacity={0.6} />;
          })}
        </svg>
      </div>

      {orb ? (
        <div className="pointer-events-none absolute inset-0">
          <Orb />
        </div>
      ) : null}

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <p className="hud glow mt-[38%] text-[clamp(0.75rem,1.4vw,0.85rem)] tracking-[0.3em] text-holo">
          {speaking ? "SPEAKING" : "LISTENING"}
          <span className="blink">_</span>
        </p>
      </div>

      {/* module nodes on the outer ring */}
      <nav aria-label="Modules" className="absolute inset-0 hidden sm:block">
        {MODULES.map((m, i) => {
          const d = NODE_ANGLES[i];
          const [x, y] = polar(318, d);
          const active = path === m.href;
          const left = d > 90 || d < -90 || d === 120;
          return (
            <Link
              key={m.id}
              href={m.href}
              className={`hud group absolute flex -translate-y-1/2 items-center gap-2 text-[clamp(0.75rem,1.1vw,0.8rem)] tracking-[0.16em] ${
                left ? "-translate-x-full flex-row-reverse" : ""
              } ${active ? "text-amber" : "text-holo hover:text-holo-strong"}`}
              style={{ left: `${(x / 600) * 100}%`, top: `${(y / 600) * 100}%` }}
              aria-current={active ? "page" : undefined}
              data-node={m.id}
            >
              <span className={`block size-2.5 rotate-45 border ${active ? "border-amber bg-amber" : "border-holo bg-bg group-hover:bg-holo"}`} />
              <span className="whitespace-nowrap uppercase">{m.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
