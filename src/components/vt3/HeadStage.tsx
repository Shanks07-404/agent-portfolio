"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Vt3Svg, type Vt3Mode } from "./Vt3Svg";

const AgentHead = dynamic(() => import("./AgentHead"), { ssr: false });

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * VT-3's body. The ink SVG is live immediately (and is all that no-JS,
 * reduced-motion and no-WebGL visitors get). The 3D head takes over on the
 * visitor's first interaction, which keeps the initial load light.
 */
export function HeadStage({ mode }: { mode: Vt3Mode }) {
  const box = useRef<HTMLDivElement>(null);
  const [three, setThree] = useState(false);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !webglAvailable()) return;
    const events = ["pointermove", "pointerdown", "scroll", "touchstart", "keydown", "wheel"] as const;
    const start = () => {
      events.forEach((e) => window.removeEventListener(e, start));
      setThree(true);
    };
    events.forEach((e) => window.addEventListener(e, start, { passive: true, once: true }));
    const warm = () => {
      if (!matchMedia("(pointer: coarse)").matches) void import("./AgentHead");
    };
    const id = typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(warm, { timeout: 4000 }) : setTimeout(warm, 2500);
    return () => {
      events.forEach((e) => window.removeEventListener(e, start));
      if (typeof window.cancelIdleCallback === "function" && typeof id === "number") window.cancelIdleCallback(id);
    };
  }, []);

  useEffect(() => {
    if (!three) return;
    const t = window.setTimeout(() => setReady(true), 300);
    return () => window.clearTimeout(t);
  }, [three]);

  useEffect(() => {
    if (!box.current) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(box.current);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={box} className="relative h-full w-full" data-vt3-body={three && ready ? "3d" : "svg"}>
      <div className={`absolute inset-0 flex items-center justify-center transition-opacity duration-500 ${three && ready ? "opacity-0" : "opacity-100"}`}>
        <Vt3Svg mode={mode} annotate className="h-[82%] max-h-[440px] w-auto" />
      </div>
      {three ? (
        <div className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}>
          <AgentHead active={visible} />
        </div>
      ) : null}
    </div>
  );
}
