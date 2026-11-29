"use client";

import { useEffect, useRef, useState } from "react";

export type Vt3Mode = "idle" | "listening" | "thinking" | "talking";

const BROWS: Record<Vt3Mode, [number, number]> = {
  idle: [0, 0],
  listening: [-6, -6],
  thinking: [8, -10],
  talking: [-3, 3],
};

/**
 * VT-3 drawn in drafting ink. Used for the dock, the no-WebGL fallback and
 * the no-JS page. Eyes follow the pointer when `track` is on.
 */
export function Vt3Svg({
  mode = "idle",
  track = true,
  annotate = false,
  className = "",
  title = "VT-3, Vrushank's agent",
}: {
  mode?: Vt3Mode;
  track?: boolean;
  annotate?: boolean;
  className?: string;
  title?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [gaze, setGaze] = useState({ x: 0.3, y: 0.2 });

  useEffect(() => {
    if (!track) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const onMove = (e: PointerEvent) => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const dx = (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2);
      const dy = (e.clientY - (r.top + r.height * 0.4)) / (window.innerHeight / 2);
      setGaze({ x: Math.max(-1, Math.min(1, dx)), y: Math.max(-1, Math.min(1, dy)) });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [track]);

  const g = mode === "thinking" ? { x: -0.6, y: -0.9 } : gaze;
  const px = g.x * 6;
  const py = g.y * 5;
  const [bl, br] = BROWS[mode];

  return (
    <svg
      ref={ref}
      viewBox={annotate ? "-30 0 300 230" : "0 0 200 200"}
      className={`vt3-svg text-ink ${className}`}
      data-mode={mode}
      role="img"
      aria-label={title}
    >
      {/* antenna */}
      <line x1="100" y1="42" x2="100" y2="16" stroke="currentColor" strokeWidth="2.5" />
      <circle className="vt3-antenna" cx="100" cy="12" r="6.5" fill="var(--redline)" stroke="currentColor" strokeWidth="2" />
      {/* ears */}
      <circle cx="26" cy="96" r="11" fill="var(--sheet)" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="174" cy="96" r="11" fill="var(--sheet)" stroke="currentColor" strokeWidth="2.5" />
      <line x1="20" y1="96" x2="32" y2="96" stroke="currentColor" strokeWidth="2" />
      <line x1="168" y1="96" x2="180" y2="96" stroke="currentColor" strokeWidth="2" />
      {/* head */}
      <rect x="32" y="42" width="136" height="112" rx="16" fill="var(--sheet)" stroke="currentColor" strokeWidth="3" />
      <rect x="46" y="58" width="108" height="80" rx="9" fill="#e3e8f4" stroke="currentColor" strokeWidth="1.6" />
      {/* rivets */}
      {[[42, 52], [158, 52], [42, 144], [158, 144]].map(([cx, cy]) => (
        <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="2.2" fill="currentColor" />
      ))}
      {/* brows */}
      <line x1="62" y1="70" x2="88" y2="70" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" transform={`rotate(${bl} 75 70)`} className="vt3-brow" />
      <line x1="112" y1="70" x2="138" y2="70" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" transform={`rotate(${br} 125 70)`} className="vt3-brow" />
      {/* eyes */}
      {[75, 125].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="94" r="16" fill="#fbfcfa" stroke="currentColor" strokeWidth="2.5" />
          <g className="vt3-pupil" style={{ transform: `translate(${px}px, ${py}px)` }}>
            <circle cx={cx} cy="94" r="7.5" fill="currentColor" />
            <circle cx={cx + 2.5} cy="91.5" r="2" fill="var(--redline)" />
          </g>
          <rect className="vt3-lid" x={cx - 17} y="77" width="34" height="34" fill="#e3e8f4" />
        </g>
      ))}
      {/* mouth grille */}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          className="vt3-bar"
          style={{ animationDelay: `${i * 90}ms` }}
          x={79 + i * 9}
          y="117"
          width="5"
          height="10"
          rx="1.5"
          fill="currentColor"
        />
      ))}
      {/* neck */}
      <rect x="84" y="154" width="32" height="14" fill="var(--sheet)" stroke="currentColor" strokeWidth="2.5" />
      <path d="M58 182 Q100 166 142 182" fill="none" stroke="currentColor" strokeWidth="2.5" />
      {annotate ? (
        <g className="hand" fontSize="11" fill="var(--ink-soft)" stroke="none">
          <line x1="-14" y1="42" x2="-14" y2="154" stroke="var(--ink-soft)" strokeWidth="1" />
          <line x1="-19" y1="42" x2="-9" y2="42" stroke="var(--ink-soft)" strokeWidth="1" />
          <line x1="-19" y1="154" x2="-9" y2="154" stroke="var(--ink-soft)" strokeWidth="1" />
          <text x="-24" y="102" transform="rotate(-90 -24 102)" textAnchor="middle">112</text>
          <line x1="141" y1="94" x2="196" y2="70" stroke="var(--ink-soft)" strokeWidth="1" />
          <text x="198" y="68">Ø32 optic</text>
          <line x1="100" y1="12" x2="160" y2="20" stroke="var(--redline)" strokeWidth="1" />
          <text x="162" y="22" fill="var(--redline)">status lamp</text>
          <line x1="121" y1="122" x2="190" y2="140" stroke="var(--ink-soft)" strokeWidth="1" />
          <text x="192" y="143">voice grille</text>
        </g>
      ) : null}
    </svg>
  );
}
