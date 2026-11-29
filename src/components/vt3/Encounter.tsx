"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { HeadStage } from "./HeadStage";
import { vt3 } from "./state";
import type { Vt3Mode } from "./Vt3Svg";
import { PERSONA_CONFIG, PERSONAS, VT3_LINES, type Persona } from "@/lib/vt3/personas";
import { profileStore } from "@/lib/vt3/profile";

type Contact = { name: string; role: string; school: string; email: string; resume: string };

export function Encounter({ contact }: { contact: Contact }) {
  const [mode, setModeState] = useState<Vt3Mode>("idle");
  const [line, setLine] = useState(VT3_LINES.greet);
  const [typed, setTyped] = useState(VT3_LINES.greet);
  const [chosen, setChosen] = useState<Persona | null>(null);
  const [answered, setAnswered] = useState(false);
  const timers = useRef<number[]>([]);

  const setMode = useCallback((m: Vt3Mode) => {
    vt3.mode = m;
    setModeState(m);
  }, []);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  /** Think, then speak the line, typing it out while the grille moves. */
  const say = useCallback(
    (text: string, thinkMs = 550) => {
      clear();
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      setLine(text);
      if (reduce) {
        setTyped(text);
        setMode("listening");
        return;
      }
      setTyped("");
      setMode("thinking");
      timers.current.push(
        window.setTimeout(() => {
          setMode("talking");
          let i = 0;
          const step = () => {
            i += 2;
            setTyped(text.slice(0, i));
            if (i < text.length) timers.current.push(window.setTimeout(step, 22));
            else timers.current.push(window.setTimeout(() => setMode("listening"), 250));
          };
          step();
        }, thinkMs),
      );
    },
    [setMode],
  );

  useEffect(() => {
    const before = profileStore.checkIn();
    let t: number;
    if (before.persona) {
      t = window.setTimeout(() => {
        setChosen(before.persona);
        setAnswered(true);
        say(VT3_LINES.greetBack(before.persona!), 300);
      }, 0);
    } else {
      // The greeting is already on the page; just let VT-3 "say" it.
      t = window.setTimeout(() => {
        setMode("talking");
        timers.current.push(window.setTimeout(() => setMode("listening"), 2200));
      }, 400);
    }
    return () => {
      window.clearTimeout(t);
      clear();
    };
  }, [say, setMode]);

  const choose = (p: Persona) => (e: React.MouseEvent) => {
    e.preventDefault();
    profileStore.setPersona(p);
    setChosen(p);
    setAnswered(true);
    say(PERSONA_CONFIG[p].ack);
  };

  const reset = () => {
    setAnswered(false);
    say("Sure. Who's asking, then?", 250);
  };

  return (
    <section className="grid min-h-[calc(100svh-3.5rem)] items-center gap-4 py-6 lg:grid-cols-12 lg:gap-10 lg:py-0" aria-label="Meet VT-3">
      <div className="flex flex-col lg:col-span-6 lg:h-[calc(100svh-3.5rem)]">
        <div className="relative h-[38svh] min-h-[260px] lg:h-auto lg:flex-1">
          <HeadStage mode={mode} />
        </div>
        <div className="pb-2 lg:pb-10">
          <p className="agent-label">VT-3 is the agent of</p>
          <h1 className="display text-[clamp(2.6rem,6vw,4.75rem)]">{contact.name}</h1>
          <p className="w-semi mt-2 text-lg font-medium">
            {contact.role}, {contact.school}
          </p>
          <p className="mt-2 flex flex-wrap gap-x-5 text-[0.95rem]">
            <a className="link" href={`mailto:${contact.email}`}>
              {contact.email}
            </a>
            <a className="link" href={contact.resume} download>
              Download CV
            </a>
          </p>
        </div>
      </div>

      <div className="lg:col-span-6">
        <div className="relative">
          <span aria-hidden className="absolute -left-10 top-9 hidden h-px w-10 bg-ink lg:block" />
          <div className="sheet-frame bg-sheet p-5 md:p-6" data-vt3-callout>
            <p className="w-condensed text-sm font-semibold text-ink-soft">VT-3</p>
            <p aria-hidden className="w-semi mt-1 min-h-[4.5em] text-[1.3rem] font-medium leading-snug md:text-[1.5rem]">
              {typed}
              {typed.length < line.length ? <span className="ml-0.5 inline-block w-[0.5ch] animate-pulse bg-ink/70">&nbsp;</span> : null}
            </p>
            <p className="sr-only" aria-live="polite">
              {line}
            </p>
          </div>
        </div>

        {!answered ? (
          <div className="mt-6">
            <div className="flex flex-wrap gap-3" role="group" aria-label="Who are you?">
              {PERSONAS.map((p) => (
                <a key={p} href={`/brief?as=${p}`} onClick={choose(p)} className="btn btn-line" data-persona={p}>
                  {PERSONA_CONFIG[p].chip}
                </a>
              ))}
            </div>
            <p className="mt-4 text-[0.95rem]">
              <Link className="link" href="/brief">
                Skip, just show me the work
              </Link>
            </p>
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link className="btn btn-solid" href={`/brief${chosen ? `?as=${chosen}` : ""}`} data-open-brief>
              Open my briefing
            </Link>
            <button type="button" className="link text-[0.95rem]" onClick={reset}>
              That&apos;s not me, change answer
            </button>
          </div>
        )}
        <p className="mt-8 max-w-md text-[0.9rem] text-ink-soft">
          VT-3 adapts what it shows to you. What it learns stays in your browser, and you can wipe it at any time.
        </p>
      </div>
    </section>
  );
}
