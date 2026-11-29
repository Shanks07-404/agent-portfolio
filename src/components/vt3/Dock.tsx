"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Role } from "@/lib/knowledge";
import { PERSONA_CONFIG, PERSONAS, VT3_LINES, type Persona } from "@/lib/vt3/personas";
import { profileStore, ROLE_WORDS, topInterests, useProfile } from "@/lib/vt3/profile";
import { Vt3Svg, type Vt3Mode } from "./Vt3Svg";

/**
 * VT-3 docked in the corner of every content page: watches what holds your
 * attention, says what it learned, and lets you correct or wipe it.
 */
export function Dock({
  serverPersona,
  urlPersona,
  tags,
}: {
  serverPersona: Persona | null;
  urlPersona: Persona | null;
  tags: Record<string, Partial<Record<Role, number>>>;
}) {
  const router = useRouter();
  const profile = useProfile();
  const [open, setOpen] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [mode, setMode] = useState<Vt3Mode>("idle");
  const lastTop = useRef<string>("");

  const speak = (text: string) => {
    setBubble(text);
    setMode("talking");
    window.setTimeout(() => setMode("listening"), 1400);
  };

  // A tailored link (?as=) wins over whatever was stored.
  useEffect(() => {
    if (urlPersona && profileStore.get().persona !== urlPersona) profileStore.setPersona(urlPersona);
  }, [urlPersona]);

  // Learn from what holds attention: 2.5s on a project counts as a look.
  useEffect(() => {
    const timers = new Map<Element, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.project!;
          if (e.isIntersecting) {
            timers.set(e.target, window.setTimeout(() => profileStore.noteView(id, tags[id] ?? {}), 2500));
          } else {
            window.clearTimeout(timers.get(e.target));
          }
        }
      },
      { threshold: 0.5 },
    );
    document.querySelectorAll("[data-project]").forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [tags]);

  // Say something when the picture of the visitor changes.
  useEffect(() => {
    const top = topInterests(profile, 1)[0];
    if (!top || profile.viewed.length < 2) return;
    if (lastTop.current && lastTop.current !== top) {
      const t = window.setTimeout(() => speak(`Noted: you keep stopping at ${ROLE_WORDS[top]}.`), 0);
      lastTop.current = top;
      return () => window.clearTimeout(t);
    }
    lastTop.current = top;
  }, [profile]);

  useEffect(() => {
    if (!bubble) return;
    const t = window.setTimeout(() => setBubble(null), 5000);
    return () => window.clearTimeout(t);
  }, [bubble]);

  // Before hydration only the server knows; afterwards the browser profile is the truth.
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const persona = hydrated ? profile.persona : serverPersona;
  const interests = topInterests(profile);

  const change = (p: Persona) => {
    profileStore.setPersona(p);
    speak(PERSONA_CONFIG[p].ack);
    router.refresh();
  };
  const forget = () => {
    profileStore.forget();
    speak(VT3_LINES.forgot);
    router.replace("/brief");
  };

  return (
    <aside className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2" aria-label="VT-3" data-dock>
      {open ? (
        <div className="sheet-frame w-[min(22rem,calc(100vw-2rem))] bg-sheet p-4 text-[0.95rem]" data-dock-panel>
          <p className="w-semi text-lg font-bold">What I know about you</p>
          <dl className="mt-3 grid grid-cols-[9.5rem_1fr] gap-x-3 gap-y-2">
            <dt className="text-ink-soft">You are</dt>
            <dd className="font-semibold">{persona ? PERSONA_CONFIG[persona].label : "not sure yet"}</dd>
            <dt className="text-ink-soft">Interested in</dt>
            <dd className="font-semibold">{interests.length ? interests.map((r) => ROLE_WORDS[r]).join(", ") : "still learning"}</dd>
            <dt className="text-ink-soft">Projects you studied</dt>
            <dd className="num font-semibold">{profile.viewed.length}</dd>
            <dt className="text-ink-soft">Visits</dt>
            <dd className="num font-semibold">{Math.max(1, profile.visits)}</dd>
          </dl>
          <p className="mt-4 text-ink-soft">Wrong? Tell me who you are:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {PERSONAS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => change(p)}
                className={`part !text-[0.85rem] ${persona === p ? "!bg-ink !text-vellum" : "hover:bg-ink hover:text-vellum"}`}
                aria-pressed={persona === p}
              >
                {PERSONA_CONFIG[p].label}
              </button>
            ))}
          </div>
          <p className="mt-4 text-[0.85rem] text-ink-soft">
            Stored only in this browser.{" "}
            <button type="button" className="link text-redline" onClick={forget}>
              Forget me
            </button>
          </p>
        </div>
      ) : null}

      {bubble ? (
        <p role="status" className="hand max-w-[16rem] border-[1.5px] border-ink bg-sheet px-3 py-2 text-[1rem] leading-snug" data-dock-bubble>
          {bubble}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? "Close what VT-3 knows about you" : "Open what VT-3 knows about you"}
        className="size-[4.5rem] rounded-full border-[1.5px] border-ink bg-sheet p-1.5 shadow-[4px_4px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
      >
        <Vt3Svg mode={mode} title="VT-3" />
      </button>
    </aside>
  );
}
