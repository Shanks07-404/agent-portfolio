"use client";

import { useEffect, useRef, useState } from "react";

type Line = { stage: "monitor" | "analyze" | "plan" | "execute"; text: string };

const SECTION_NAMES: Record<string, string> = {
  about: "About",
  projects: "Projects",
  experience: "Experience",
  skills: "Skills",
  achievements: "Achievements",
  journey: "Journey",
  contact: "Contact",
};

function observe(): Line[] {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown timezone";
  let source = "direct visit";
  try {
    if (document.referrer) {
      const host = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (host && host !== location.hostname) source = `arrived via ${host}`;
    }
  } catch {}
  const role = new URLSearchParams(location.search).get("role");
  return [
    { stage: "monitor", text: `operator detected: ${coarse ? "touch device" : "desktop"}, ${tz}, ${source}` },
    { stage: "analyze", text: role ? `role signal from link: ${role}` : "no role signal yet, using the default policy" },
    { stage: "plan", text: "lead with agent systems, then ML research" },
    { stage: "execute", text: "layout ready. Scroll to open the core." },
  ];
}

/**
 * The agent narrating what it observes, typed one line at a time.
 * Decorative for assistive tech (aria-hidden); the same facts are in the page.
 */
export function Narration() {
  const [line, setLine] = useState<Line | null>(null);
  const [shown, setShown] = useState("");
  const queue = useRef<Line[]>([]);
  const busy = useRef(false);

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const speed = reduce ? 0 : 18;

    const play = () => {
      if (busy.current) return;
      const next = queue.current.shift();
      if (!next) return;
      busy.current = true;
      setLine(next);
      let i = 0;
      const tick = () => {
        i = speed ? i + 1 : next.text.length;
        setShown(next.text.slice(0, i));
        if (i < next.text.length) window.setTimeout(tick, speed);
        else
          window.setTimeout(() => {
            busy.current = false;
            play();
          }, queue.current.length ? 900 : 0);
      };
      tick();
    };

    const start = window.setTimeout(() => {
      queue.current.push(...observe());
      play();
    }, 600);

    let last = "";
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const name = SECTION_NAMES[e.target.id];
          if (!name || name === last) continue;
          last = name;
          queue.current = [{ stage: "monitor", text: `operator reading ${name}` }];
          play();
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    Object.keys(SECTION_NAMES).forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });

    return () => {
      window.clearTimeout(start);
      io.disconnect();
    };
  }, []);

  return (
    <p aria-hidden className="w-condensed mt-5 flex min-h-[1.6em] max-w-xl items-baseline gap-2 text-[1rem]" data-narration>
      {line ? (
        <>
          <span className={`hand shrink-0 ${line.stage === "execute" ? "text-redline" : "text-ink-soft"}`}>{line.stage} ›</span>
          <span className="font-medium">
            {shown}
            <span className="boot-cursor-live ml-0.5 inline-block w-[0.5ch] animate-pulse bg-ink/70">&nbsp;</span>
          </span>
        </>
      ) : null}
    </p>
  );
}
