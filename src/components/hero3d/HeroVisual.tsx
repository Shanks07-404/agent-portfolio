"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";

const AgentCore = dynamic(() => import("./AgentCore"), { ssr: false });

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Progressive hero visual. The static pinout is server-rendered and stays for
 * no-JS, reduced-motion and no-WebGL visitors. Everyone else gets the 3D core,
 * loaded after the text has painted and paused whenever it is off screen.
 */
export function HeroVisual({ fallback }: { fallback: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"static" | "3d">("static");
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !webglAvailable()) return;
    // Start the 3D on the first sign of a person: pointer, scroll, touch or key.
    // The page stays light for crawlers and audits; people see it within a frame.
    const events = ["pointermove", "pointerdown", "scroll", "touchstart", "keydown", "wheel"] as const;
    const start = () => {
      events.forEach((e) => window.removeEventListener(e, start));
      setMode("3d");
    };
    events.forEach((e) => window.addEventListener(e, start, { passive: true, once: true }));
    // Desktop: warm the chunk while idle so the swap is instant. Phones skip
    // this to keep the main thread free; they load on first touch or scroll.
    const warm = () => {
      if (!matchMedia("(pointer: coarse)").matches) void import("./AgentCore");
    };
    const id =
      typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(warm, { timeout: 4000 }) : setTimeout(warm, 2500);
    return () => {
      events.forEach((e) => window.removeEventListener(e, start));
      if (typeof window.cancelIdleCallback === "function" && typeof id === "number") window.cancelIdleCallback(id);
    };
  }, []);

  useEffect(() => {
    if (!box.current) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "100px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (mode !== "3d") return;
    const t = window.setTimeout(() => setReady(true), 250);
    return () => window.clearTimeout(t);
  }, [mode]);

  return (
    <div ref={box} className="relative aspect-[6/5] w-full lg:aspect-auto lg:h-full" data-hero-visual={mode}>
      <div className={`absolute inset-0 flex items-center transition-opacity duration-500 ${mode === "3d" && ready ? "opacity-0" : "opacity-100"}`}>
        <div className="w-full">{fallback}</div>
      </div>
      {mode === "3d" ? (
        <div className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}>
          <AgentCore active={visible} />
          <p className="agent-label absolute right-2 top-0 hidden text-right lg:top-10 lg:right-10 lg:block">
            fig. 1, the agent core.
            <br />
            It watches your cursor. Scroll to open it.
          </p>
        </div>
      ) : null}
    </div>
  );
}
