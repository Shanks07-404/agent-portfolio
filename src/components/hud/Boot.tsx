"use client";

import { useEffect } from "react";

const LINES: [string, string][] = [
  ["Initializing", "VT-3"],
  ["Loading memory", "10 systems"],
  ["Registering tools", "32"],
  ["Calibrating optics", "OK"],
  ["Operator", "detected"],
];

/** First-visit boot sequence. CSS-driven; this only wires the skip. */
export function Boot() {
  useEffect(() => {
    const root = document.documentElement;
    const end = () => root.removeAttribute("data-boot");
    const t = window.setTimeout(end, 1600);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div
      className="boot fixed inset-0 z-50 cursor-pointer flex-col items-center justify-center bg-bg"
      onClick={() => document.documentElement.removeAttribute("data-boot")}
      aria-hidden
    >
      <div className="hud w-[min(26rem,85vw)]">
        <p className="glow mb-6 text-center text-3xl font-semibold tracking-[0.4em] text-holo">VT-3</p>
        <ul className="space-y-1.5 text-sm tracking-[0.14em]">
          {LINES.map(([k, v], i) => (
            <li key={k} className="boot-line flex gap-2 uppercase" style={{ ["--i" as string]: i }}>
              <span className="text-holo-dim">{k}</span>
              <span className="mb-1 flex-1 border-b border-dotted border-holo-line" />
              <span className="text-holo">{v}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 h-px w-full bg-holo-line">
          <div className="boot-bar h-px w-full bg-holo shadow-[0_0_10px_var(--holo)]" />
        </div>
        <p className="hud-label mt-4 text-center">Click to skip</p>
      </div>
    </div>
  );
}
