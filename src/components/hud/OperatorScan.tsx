"use client";

import { useEffect, useState } from "react";
import { PERSONA_CONFIG, PERSONAS, type Persona } from "@/lib/vt3/personas";
import { profileStore, ROLE_WORDS, topInterests, useProfile } from "@/lib/vt3/profile";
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

/**
 * What VT-3 can see about the visitor, live and honest. Everything here
 * stays in the visitor's browser.
 */
export function OperatorScan() {
  const profile = useProfile();
  const [scan, setScan] = useState<Scan | null>(null);
  const [secs, setSecs] = useState(0);

  useEffect(() => {
    const t0 = Date.now();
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
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone?.split("/").pop()?.replace(/_/g, " ") ?? "Unknown",
        source,
      });
    }, 0);
    const id = window.setInterval(() => setSecs(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);

  const identify = (p: Persona) => {
    profileStore.setPersona(p);
    assistant.say(PERSONA_CONFIG[p].ack);
  };

  const forget = () => {
    profileStore.forget();
    assistant.say("Done. I've forgotten everything about you.");
  };

  const interests = topInterests(profile);
  const mm = String(Math.floor(secs / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");

  return (
    <div className="space-y-4" data-scan>
      <section className="holo-panel p-5" aria-label="Operator scan">
        <p className="hud-label">Operator scan</p>
        <dl className="mt-3 space-y-1.5">
          <Row k="Device" v={scan?.device ?? "…"} />
          <Row k="Zone" v={scan?.tz ?? "…"} />
          <Row k="Source" v={scan?.source ?? "…"} />
          <Row k="Session" v={`${mm}:${ss}`} />
          <Row k="Identity" v={profile.persona ? PERSONA_CONFIG[profile.persona].label : "Unknown"} accent={!!profile.persona} />
          <Row k="Interest" v={interests.length ? interests.map((r) => ROLE_WORDS[r]).join(", ") : "Learning"} />
          <Row k="Studied" v={`${profile.viewed.length} missions`} />
        </dl>
      </section>

      <section className="holo-panel p-5" aria-label="Identify yourself">
        <p className="hud-label">Identify yourself</p>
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
          VT-3 tunes what it shows to you. It all stays in this browser.{" "}
          <button type="button" className="link" onClick={forget}>
            Forget me
          </button>
        </p>
      </section>
    </div>
  );
}
