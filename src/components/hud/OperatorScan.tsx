"use client";

import { useEffect, useState } from "react";
import { PERSONA_CONFIG, PERSONAS, type Persona } from "@/lib/vt3/personas";
import { profileStore, ROLE_WORDS, topInterests, useProfile } from "@/lib/vt3/profile";
import { coverage, MODULE_WORDS, seenModules, sessions, studiedMissions, TRACKED_MODULES, useSessions } from "@/lib/vt3/session";
import { companyStore, roleStore } from "@/lib/vt3/company";
import { assistant } from "./assistant";

type Scan = { device: string; tz: string; source: string };

function Row({ k, v, accent }: { k: string; v: string; accent?: boolean }) {
  return (
    <div className="flex items-baseline gap-2 text-[0.82rem]">
      <dt className="hud shrink-0 uppercase tracking-[0.12em] text-holo-dim">{k}</dt>
      <span aria-hidden className="mb-1 flex-1 border-b border-dotted border-holo-line" />
      <dd className={`hud num text-right uppercase tracking-[0.08em] ${accent ? "text-amber" : "text-holo"}`}>{v}</dd>
    </div>
  );
}

/** Time on site, ticking on its own so nothing else re-renders. */
function SessionClock() {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const t0 = Date.now();
    const id = window.setInterval(() => setSecs(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, []);
  return <Row k="Time here" v={`${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`} />;
}

/**
 * What VT-3 can see about the visitor, live and honest. Everything here
 * stays in the visitor's browser.
 */
export function OperatorScan({ totalMissions }: { totalMissions: number }) {
  const profile = useProfile();
  const history = useSessions();
  const cur = history.at(-1);
  const pct = coverage(history, totalMissions);
  const seen = seenModules(history);
  const [scan, setScan] = useState<Scan | null>(null);

  useEffect(() => {
    const first = window.setTimeout(() => {
      let source = "Direct";
      try {
        if (document.referrer) {
          const host = new URL(document.referrer).hostname.replace(/^www\./, "");
          if (host !== location.hostname) source = host;
        }
      } catch {}
      setScan({
        device: matchMedia("(pointer: coarse)").matches ? "Touch" : "Desktop",
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone?.split("/").pop()?.replace(/_/g, " ") ?? "Not sure yet",
        source,
      });
    }, 0);
    return () => window.clearTimeout(first);
  }, []);

  const identify = (p: Persona) => {
    profileStore.setPersona(p);
    assistant.say(PERSONA_CONFIG[p].ack);
  };

  const forget = () => {
    profileStore.forget();
    sessions.forget();
    companyStore.forget();
    roleStore.forget();
    assistant.say("Done. I've forgotten everything about you.");
  };

  const interests = topInterests(profile);

  return (
    <div className="space-y-4" data-scan>
      <section className="holo-panel p-5" aria-label="About your visit">
        <p className="hud-label">About your visit</p>
        <dl className="mt-3 space-y-1.5">
          <Row k="Device" v={scan?.device ?? "…"} />
          <Row k="Time zone" v={scan?.tz ?? "…"} />
          <Row k="Came from" v={scan?.source ?? "…"} />
          <SessionClock />
          <Row k="You are" v={profile.persona ? PERSONA_CONFIG[profile.persona].label : "Not sure yet"} accent={!!profile.persona} />
          <Row k="Interested in" v={interests.length ? interests.map((r) => ROLE_WORDS[r]).join(", ") : "Still learning"} />
          <Row k="Visits" v={String(Math.max(1, history.length))} />
        </dl>
      </section>

      <section className="holo-panel p-5" aria-label="Who are you?">
        <p className="hud-label">Who are you?</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {PERSONAS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => identify(p)}
              aria-pressed={profile.persona === p}
              data-persona={p}
              className={`hud border px-2 py-2 text-[0.75rem] uppercase tracking-[0.14em] transition-colors ${
                profile.persona === p ? "border-amber bg-amber/15 text-amber" : "border-holo-line text-holo hover:border-holo hover:bg-holo/10"
              }`}
            >
              {PERSONA_CONFIG[p].label}
            </button>
          ))}
        </div>
        <p className="mt-4 text-[0.8rem] leading-snug text-holo-dim">
          What VT-3 learns about you stays in this browser. Vrushank only sees anonymous totals.{" "}
          <button type="button" className="link" onClick={forget}>
            Forget me
          </button>
        </p>
      </section>
      <section className="holo-panel p-5" aria-label="What VT-3 has learned" data-learned>
        <div className="flex items-baseline justify-between">
          <p className="hud-label">How much you&apos;ve seen</p>
          <p className="hud num glow text-xl text-holo-strong" data-coverage>
            {pct}%
          </p>
        </div>
        <div className="mt-2 flex gap-[3px]" aria-hidden>
          {Array.from({ length: 20 }, (_, i) => (
            <span key={i} className={`h-2 flex-1 ${i < Math.round(pct / 5) ? "bg-holo shadow-[0_0_6px_var(--holo)]" : "bg-holo/10"}`} />
          ))}
        </div>
        <dl className="mt-4 space-y-1.5">
          <Row k="Sections" v={`${seen.length} of ${TRACKED_MODULES.length}`} />
          <Row k="Projects read" v={`${studiedMissions(history).length} of ${totalMissions}`} />
        </dl>
        {cur && Object.keys(cur.modules).length ? (
          <>
            <p className="hud-label mt-4">This visit, by section</p>
            <ul className="mt-2 space-y-1">
              {TRACKED_MODULES.filter((m) => cur.modules[m]).map((m) => {
                const s2 = Math.round((cur.modules[m] ?? 0) / 1000);
                return (
                  <li key={m} className="hud flex justify-between text-[0.75rem] uppercase tracking-[0.12em] text-holo">
                    <span>{MODULE_WORDS[m]}</span>
                    <span className="num text-holo-dim">
                      {String(Math.floor(s2 / 60)).padStart(2, "0")}:{String(s2 % 60).padStart(2, "0")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
      </section>

    </div>
  );
}
