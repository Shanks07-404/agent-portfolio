"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PERSONA_CONFIG } from "@/lib/vt3/personas";
import { profileStore } from "@/lib/vt3/profile";
import { recap, report, sessions } from "@/lib/vt3/session";
import { companyStore } from "@/lib/vt3/company";
import { assistant, useAssistant } from "./assistant";
import { intent, MODULES, OPEN_LINES, type ModuleId } from "./modules";

const SUGGEST = ["Show projects", "I'm a recruiter", "What have I seen?", "Research", "Send CV", "Who are you?"];

/** VT-3's voice and the visitor's command line. */
export function CommandBar({ resume, totalMissions }: { resume: string; totalMissions: number }) {
  const router = useRouter();
  const path = usePathname();
  const { log, typed, speaking } = useAssistant();
  const [value, setValue] = useState("");
  const first = useRef(true);

  // Greet once, after the boot sequence if it is playing.
  useEffect(() => {
    const before = profileStore.checkIn();
    const prev = sessions.begin();
    const booting = document.documentElement.dataset.boot === "play";
    const t = window.setTimeout(
      () => {
        // If the visitor already started talking, don't talk over them.
        if (assistant.get().log.length) return;
        const p = before.persona;
        if (prev) {
          const who = p ? ` Still tuned for a ${PERSONA_CONFIG[p].label.toLowerCase()}.` : "";
          assistant.say(`Welcome back.${who} ${recap(prev, sessions.all())}`);
        } else {
          assistant.say(
            p
              ? `Welcome back. Still tuned for a ${PERSONA_CONFIG[p].label.toLowerCase()}. Say the word if that changed.`
              : "VT-3 online. I'm the personal agent of Vrushank Tipnis, ML and agentic AI engineer. Tell me who you are, or ask for his projects.",
          );
        }
      },
      booting ? 2700 : 400,
    );
    return () => window.clearTimeout(t);
  }, []);

  // Narrate module changes, whichever way the visitor navigated.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const m = MODULES.find((x) => x.href === path);
    if (m) assistant.say(OPEN_LINES[m.id as ModuleId](profileStore.get().persona));
  }, [path]);

  const run = (text: string) => {
    const t = text.trim();
    if (!t) return;
    assistant.you(t);
    setValue("");
    sessions.command();
    const it = intent(t);
    if (it.action === "report") {
      assistant.say(report(sessions.all(), totalMissions));
      return;
    }
    if (it.persona) {
      profileStore.setPersona(it.persona);
    }
    if (it.action === "forget") {
      profileStore.forget();
      sessions.forget();
      companyStore.forget();
    }
    if (it.action === "cv") {
      const a = document.createElement("a");
      a.href = resume;
      a.download = "";
      a.click();
    }
    if (it.href && it.href !== path) {
      router.push(it.href);
      // The route narrator speaks for module opens; only speak here for home.
      if (!MODULES.some((m) => m.href === it.href)) assistant.say(it.reply);
      return;
    }
    assistant.say(it.reply);
  };

  const recent = log.slice(-3);

  return (
    <footer className="sticky bottom-0 z-30 shrink-0 border-t border-holo-line bg-bg/85 px-4 py-3 backdrop-blur-md lg:static lg:px-6" data-command>
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,34rem)] lg:items-end lg:gap-8">
        <div className="min-h-[2.6rem] min-w-0 space-y-1 lg:min-h-[3.2rem]" aria-live="polite">
          {recent.map((m, i) => {
            const last = i === recent.length - 1;
            const text = last && m.from === "vt3" ? typed : m.text;
            return (
              <p
                key={m.id}
                className={`text-[0.95rem] leading-snug ${last ? "line-clamp-3 text-holo-strong lg:line-clamp-none" : "hidden text-holo-dim lg:block"}`}
                data-msg={m.from}
              >
                <span className={`hud mr-2 text-[0.75rem] tracking-[0.16em] ${m.from === "you" ? "text-amber" : "text-holo"}`}>
                  {m.from === "you" ? "YOU" : "VT-3"} ›
                </span>
                <span aria-hidden={last && m.from === "vt3"}>{text}</span>
                {last && m.from === "vt3" ? <span className="sr-only">{m.text}</span> : null}
                {last && speaking ? <span className="blink ml-0.5 text-holo">▍</span> : null}
              </p>
            );
          })}
        </div>

        <div className="min-w-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(value);
            }}
            className="flex items-center gap-2 border border-holo-line bg-holo/5 px-3 focus-within:border-holo focus-within:shadow-[var(--glow)]"
          >
            <span className="hud text-[0.75rem] tracking-[0.16em] text-holo" aria-hidden>
              ›
            </span>
            <label htmlFor="vt3-input" className="sr-only">
              Ask VT-3
            </label>
            <input
              id="vt3-input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Ask VT-3: projects, skills, research, contact…"
              autoComplete="off"
              className="h-11 flex-1 bg-transparent text-[0.95rem] text-holo-strong placeholder:text-holo-dim focus:outline-none"
            />
            <button type="submit" className="hud text-[0.75rem] uppercase tracking-[0.16em] text-holo hover:text-amber">
              Send
            </button>
          </form>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {SUGGEST.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => run(s)}
                className="hud shrink-0 border border-holo-line px-2.5 py-1 text-[0.75rem] uppercase tracking-[0.12em] text-holo-dim hover:border-holo hover:text-holo"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
