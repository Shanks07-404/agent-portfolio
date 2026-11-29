"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PERSONA_CONFIG } from "@/lib/vt3/personas";
import { profileStore } from "@/lib/vt3/profile";
import { recap, report, sessions } from "@/lib/vt3/session";
import { companyStore, roleStore } from "@/lib/vt3/company";
import { assistant, useAssistant } from "./assistant";
import { track } from "@/lib/analytics/client";
import { classify, SOURCE_LABEL } from "@/lib/analytics/sources";
import { companyMention, intent, MODULES, OPEN_LINES, roleMention, type CompanyRef, type ModuleId } from "./modules";
import { ask, type KB } from "@/lib/vt3/ask";
import { plainStore } from "@/lib/vt3/plain";
import { FIT_EVENT, FIT_HANDOFF } from "@/lib/vt3/fit-handoff";
import { undoStore, useLastChange } from "@/lib/vt3/undo";
import Link from "next/link";

/** Where the visitor came from, in words VT-3 can say. */
function arrivedFrom(): string | null {
  const q = new URLSearchParams(location.search);
  const { src } = classify({ tag: q.get("src") ?? q.get("ref") ?? q.get("utm_source"), referrer: document.referrer, selfHost: location.hostname });
  return src === "direct" || src === "company" || src === "other" ? null : SOURCE_LABEL[src];
}

const SUGGEST = ["Does he know RAG?", "When does he graduate?", "Check a job description", "I'm a recruiter", "Show projects", "What have I seen?", "Send CV"];

/** VT-3's voice and the visitor's command line. */
export function CommandBar({ resume, totalMissions, companies, kb }: { resume: string; totalMissions: number; companies: CompanyRef[]; kb: KB }) {
  const router = useRouter();
  const path = usePathname();
  const { log, typed, speaking } = useAssistant();
  const [value, setValue] = useState("");
  const first = useRef(true);
  /** set when a command navigates and speaks for itself */
  const quiet = useRef(false);

  // Greet once, after the boot sequence if it is playing.
  useEffect(() => {
    const before = profileStore.checkIn();
    const prev = sessions.begin();
    const booting = document.documentElement.dataset.boot === "play";
    const t = window.setTimeout(
      () => {
        // If the visitor already started talking, don't talk over them.
        if (assistant.get().log.length) return;
        if (plainStore.get()) {
          assistant.say("Plain view is on. Ask me anything about Vrushank: skills, projects, graduation, availability.");
          return;
        }
        const p = before.persona;
        if (prev) {
          const who = p ? ` Still tuned for a ${PERSONA_CONFIG[p].label.toLowerCase()}.` : "";
          assistant.say(`Welcome back.${who} ${recap(prev, sessions.all())}`);
        } else if (!p && arrivedFrom()) {
          assistant.say(
            `Hello, visitor from ${arrivedFrom()}. I'm VT-3, Vrushank's agent. If you're hiring, tell me the company and the role, and I'll tailor what you see.`,
          );
        } else {
          assistant.say(
            p
              ? `Welcome back. Still tuned for a ${PERSONA_CONFIG[p].label.toLowerCase()}. Say the word if that changed.`
              : "VT-3 online. I'm the personal agent of Vrushank Tipnis, ML and agentic AI engineer. Tell me who you are, or ask for his projects.",
          );
        }
      },
      booting ? 1500 : 300,
    );
    return () => window.clearTimeout(t);
  }, []);

  // Narrate module changes, whichever way the visitor navigated.
  useEffect(() => {
    if (first.current || quiet.current) {
      first.current = false;
      quiet.current = false;
      return;
    }
    const m = MODULES.find((x) => x.href === path);
    if (m && !plainStore.get()) assistant.say(OPEN_LINES[m.id as ModuleId](profileStore.get().persona));
  }, [path]);

  const run = (text: string) => {
    const t = text.trim();
    if (!t) return;
    assistant.you(t);
    setValue("");
    sessions.command();
    const low = t.toLowerCase().replace(/[.!?]+$/, "").trim();
    // Fit check against a job description.
    if (/\b(check (a |the )?(job description|jd|fit)|fit check|job description|compare (him )?(to|with|against) (a |the |my )?(job|role|jd))\b/.test(low)) {
      track({ t: "cmd", k: "nav" });
      if (path !== "/fit") router.push("/fit");
      assistant.say("Paste the job description and I'll match each skill it asks for to the project that proves it. It stays in your browser.");
      return;
    }
    // Undo VT-3's last change.
    if (/^(undo( that)?|revert( that)?|go back to before|change it back)$/.test(low)) {
      const what = undoStore.undo();
      assistant.say(what ? `Undone: ${what.charAt(0).toLowerCase()}${what.slice(1)}.` : "Nothing to undo: I haven't changed anything for you yet.");
      return;
    }
    // Plain view on / off.
    if (/\b(plain (view|mode)|stop tailoring|turn off tailoring|no tailoring|don'?t (tailor|personali[sz]e)|normal (view|mode)|static (view|mode))\b/.test(low) && !/\b(off|exit|leave)\s+plain\b/.test(low)) {
      plainStore.set(true);
      assistant.say("Plain view on. Everyone sees the same site now, and I'll only speak when asked.");
      return;
    }
    if (/\b(tailor (again|it|for me)|turn (on )?tailoring( back)? on|tailoring on|exit plain|leave plain|plain (view|mode) off|adaptive (view|mode))\b/.test(low)) {
      plainStore.set(false);
      assistant.say("Tailoring is back on. Tell me who you are and I'll tune the site.");
      return;
    }
    // "I'm from Acme": use a prepared briefing if there is one.
    const named = companyMention(t);
    if (named) {
      const hit = companies.find((c) => c.name.toLowerCase() === named.toLowerCase() || named.toLowerCase().includes(c.name.toLowerCase()));
      track({ t: "cmd", k: "company" });
      if (hit) {
        router.push(`/for/${hit.slug}`);
        return;
      }
      undoStore.record(`Set you as a recruiter from ${named}`);
      if (!profileStore.get().persona) profileStore.setPersona("recruiter");
      undoStore.settle();
      assistant.say(`Noted: ${named}. I don't have a briefing prepared for ${named} yet. Which role are you hiring for: ML, agents, backend or research? I'll tune everything to it.`);
      return;
    }
    // Questions about him: answered from his knowledge base, never guessed.
    const answer = ask(t, kb);
    if (answer) {
      track({ t: "cmd", k: answer.kind === "unknown" ? "unknown" : "ask" });
      assistant.say(answer.text, answer.links);
      return;
    }
    const role = roleMention(t);
    if (role) {
      track({ t: "cmd", k: "role" });
      track({ t: "role", r: role });
      const words0 = { ml: "ML", agents: "agentic AI", backend: "backend", research: "research" }[role];
      undoStore.record(`Tuned the projects for ${words0} roles`);
      if (!profileStore.get().persona) profileStore.setPersona("recruiter");
      roleStore.set(role);
      undoStore.settle();
      profileStore.noteView(`role:${role}`, { [role]: 1 });
      const words = { ml: "ML", agents: "agentic AI", backend: "backend", research: "research" }[role];
      if (path !== "/projects") quiet.current = true;
      router.push("/projects");
      assistant.say(`Tuning for ${words} roles. The missions that fit best are first; the rest are one scroll away.`);
      return;
    }
    const it = intent(t);
    track({
      t: "cmd",
      k: it.action === "report" ? "report" : it.action === "cv" ? "cv" : it.action === "forget" ? "forget" : it.persona ? "persona" : it.href ? "nav" : /don't have that/.test(it.reply) ? "unknown" : "who",
    });
    if (it.action === "report") {
      assistant.say(report(sessions.all(), totalMissions));
      return;
    }
    if (it.persona) {
      undoStore.record(`Tuned for a ${PERSONA_CONFIG[it.persona].label.toLowerCase()}`);
      profileStore.setPersona(it.persona);
      undoStore.settle();
    }
    if (it.action === "forget") {
      profileStore.forget();
      sessions.forget();
      companyStore.forget();
      roleStore.forget();
      undoStore.clear();
    }
    if (it.action === "cv") {
      track({ t: "cv" });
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
  const lastChange = useLastChange();

  return (
    <footer className="command-bar sticky bottom-0 z-30 shrink-0 border-t border-holo-line bg-bg/92 px-4 py-3 lg:static lg:px-6" data-command>
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,34rem)] lg:items-end lg:gap-8">
        <div className="min-h-[2.6rem] min-w-0 space-y-1 lg:min-h-[3.2rem]" aria-live="polite" data-cmd-log>
          {recent.map((m, i) => {
            const last = i === recent.length - 1;
            const text = last && m.from === "vt3" ? typed : m.text;
            return (
              <div key={m.id} data-msg={m.from} className={last ? "" : "hidden lg:block"}>
                <p className={`text-[0.95rem] leading-snug ${last ? "line-clamp-4 text-holo-strong lg:line-clamp-none" : "text-holo-dim"}`}>
                  <span className={`hud mr-2 text-[0.75rem] tracking-[0.16em] ${m.from === "you" ? "text-amber" : "text-holo"}`}>
                    {m.from === "you" ? "YOU" : "VT-3"} ›
                  </span>
                  <span aria-hidden={last && m.from === "vt3"}>{text}</span>
                  {last && m.from === "vt3" ? <span className="sr-only">{m.text}</span> : null}
                  {last && speaking ? <span className="blink ml-0.5 text-holo">▍</span> : null}
                </p>
                {last && !speaking && m.links?.length ? (
                  <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1" data-msg-links>
                    {m.links.map((l) =>
                      l.href.startsWith("/") && !l.href.endsWith(".pdf") ? (
                        <Link key={l.href} href={l.href} className="link text-[0.88rem]">
                          {l.label}
                        </Link>
                      ) : (
                        <a key={l.href} href={l.href} className="link text-[0.88rem]" {...(l.href.endsWith(".pdf") ? { download: "" } : {})}>
                          {l.label}
                        </a>
                      ),
                    )}
                  </p>
                ) : null}
              </div>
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
              onPaste={(e) => {
                // A whole job description pasted here goes straight to the fit check.
                const text = e.clipboardData.getData("text");
                if (text.length < 250) return;
                e.preventDefault();
                assistant.you("(pasted a job description)");
                if (path === "/fit") {
                  window.dispatchEvent(new CustomEvent(FIT_EVENT, { detail: text.slice(0, 12000) }));
                  return;
                }
                try {
                  sessionStorage.setItem(FIT_HANDOFF, text.slice(0, 12000));
                } catch {}
                router.push("/fit");
              }}
              maxLength={200}
              placeholder="Ask about Vrushank: skills, projects, graduation…"
              autoComplete="off"
              className="h-11 flex-1 bg-transparent text-[0.95rem] text-holo-strong placeholder:text-holo-dim focus:outline-none focus-visible:outline-none"
            />
            <button type="submit" className="hud text-[0.75rem] uppercase tracking-[0.16em] text-holo hover:text-amber">
              Send
            </button>
          </form>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" data-cmd-suggest>
            {lastChange ? (
              <button
                type="button"
                onClick={() => run("undo")}
                data-undo
                title={`Undo: ${lastChange}`}
                className="hud shrink-0 border border-amber/60 px-2.5 py-1 text-[0.75rem] uppercase tracking-[0.12em] text-amber hover:bg-amber/10"
              >
                ↶ Undo
              </button>
            ) : null}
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
