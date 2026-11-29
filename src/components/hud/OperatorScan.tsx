"use client";

import { PERSONA_CONFIG, PERSONAS, type Persona } from "@/lib/vt3/personas";
import { profileStore, ROLE_WORDS, topInterests, useProfile } from "@/lib/vt3/profile";
import { coverage, MODULE_WORDS, seenModules, sessions, studiedMissions, TRACKED_MODULES, useSessions } from "@/lib/vt3/session";
import { companyStore, roleStore } from "@/lib/vt3/company";
import { assistant } from "./assistant";
import { undoStore } from "@/lib/vt3/undo";
import { plainStore, usePlain } from "@/lib/vt3/plain";

function Row({ k, v, accent }: { k: string; v: string; accent?: boolean }) {
  return (
    <div className="flex items-baseline gap-2 text-[0.85rem]">
      <dt className="hud shrink-0 uppercase tracking-[0.08em] text-holo-dim">{k}</dt>
      <span aria-hidden className="mb-1 flex-1 border-b border-dotted border-holo-line" />
      <dd className={`hud num text-right uppercase tracking-[0.06em] ${accent ? "text-amber" : "text-holo"}`}>{v}</dd>
    </div>
  );
}

/**
 * Who the visitor is (if they say) and what they've covered so far.
 * Everything here stays in the visitor's browser.
 */
export function OperatorScan({ totalMissions }: { totalMissions: number }) {
  const profile = useProfile();
  const history = useSessions();
  const cur = history.at(-1);
  const pct = coverage(history, totalMissions);
  const seen = seenModules(history);
  const identify = (p: Persona) => {
    undoStore.record(`Tuned for a ${PERSONA_CONFIG[p].label.toLowerCase()}`);
    profileStore.setPersona(p);
    undoStore.settle();
    assistant.say(PERSONA_CONFIG[p].ack);
  };

  const forget = () => {
    profileStore.forget();
    sessions.forget();
    companyStore.forget();
    roleStore.forget();
    undoStore.clear();
    assistant.say("Done. I've forgotten everything about you.");
  };

  const interests = topInterests(profile);
  const plain = usePlain();

  return (
    <div className="space-y-4" data-scan>
      <section className="holo-panel p-5" aria-label="Who are you?">
        <p className="hud-label">Who are you?</p>
        {plain ? (
          <p className="mt-3 text-[0.9rem] leading-snug text-holo-strong/90" data-plain-note>
            Plain view is on: the site looks the same for everyone and VT-3 only speaks when asked.{" "}
            <button type="button" className="link" onClick={() => plainStore.set(false)}>
              Turn tailoring back on
            </button>
          </p>
        ) : (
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
        )}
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
          <Row k="You are" v={profile.persona ? PERSONA_CONFIG[profile.persona].label : "Not sure yet"} accent={!!profile.persona} />
          <Row k="Interested in" v={interests.length ? interests.map((r) => ROLE_WORDS[r]).join(", ") : "Still learning"} />
          <Row k="Sections" v={`${seen.length} of ${TRACKED_MODULES.length}`} />
          <Row k="Projects read" v={`${studiedMissions(history).length} of ${totalMissions}`} />
          <Row k="Visits" v={String(Math.max(1, history.length))} />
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
