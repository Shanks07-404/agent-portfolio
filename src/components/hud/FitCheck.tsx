"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { KB } from "@/lib/vt3/ask";
import { checkFit, type Evidence, type FitReport } from "@/lib/vt3/fit";
import { track } from "@/lib/analytics/client";
import { assistant } from "./assistant";
import { FIT_EVENT, FIT_HANDOFF } from "@/lib/vt3/fit-handoff";

const SAMPLE = `Machine Learning Intern (Summer 2027), Dubai

Requirements
- Pursuing a Bachelor's in Computer Science
- Strong Python, pandas and scikit-learn
- Experience building LLM agents with LangChain or LangGraph, and RAG
- Feature engineering and model evaluation
- PyTorch

Nice to have
- FastAPI or Flask
- Docker
- Experience with the OpenAI API`;


const EVIDENCE: Record<Evidence, { label: string; c: string }> = {
  proven: { label: "Proven in a project", c: "data" },
  "in-work": { label: "Shown in his internships", c: "agents" },
  related: { label: "Related, not direct", c: "work" },
  "on-cv": { label: "On his CV", c: "language" },
  gap: { label: "Not on file", c: "backend" },
};
const BAND: Record<FitReport["band"], { label: string; c: string }> = {
  strong: { label: "Strong skills match", c: "data" },
  good: { label: "Good skills match", c: "agents" },
  partial: { label: "Partial skills match", c: "work" },
  weak: { label: "Weak skills match", c: "backend" },
  unclear: { label: "Not enough to go on", c: "infra" },
};

export function FitCheck({ kb, email }: { kb: KB; email: string }) {
  const [jd, setJd] = useState("");
  const [report, setReport] = useState<FitReport | null>(null);
  const [copied, setCopied] = useState(false);

  const run = (text: string) => {
    const r = checkFit(text, kb);
    setReport(r);
    setCopied(false);
    track({ t: "fit", band: r.band });
    assistant.say(r.summary);
    window.setTimeout(() => document.getElementById("fit-result")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 50);
  };

  // A job description pasted into the command bar arrives here.
  useEffect(() => {
    let text: string | null = null;
    try {
      text = sessionStorage.getItem(FIT_HANDOFF);
      sessionStorage.removeItem(FIT_HANDOFF);
    } catch {}
    const t = text
      ? window.setTimeout(() => {
          setJd(text);
          run(text);
        }, 0)
      : undefined;
    const onPasteHere = (e: Event) => {
      const jdText = (e as CustomEvent<string>).detail;
      setJd(jdText);
      run(jdText);
    };
    window.addEventListener(FIT_EVENT, onPasteHere);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener(FIT_EVENT, onPasteHere);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const subject = useMemo(() => {
    const first = jd.split(/\r?\n/).find((l) => l.trim())?.trim().slice(0, 80) ?? "a role";
    return `Re: ${first}`;
  }, [jd]);

  const plainSummary = (r: FitReport) =>
    [
      `Vrushank Tipnis: ${r.summary}`,
      "",
      ...r.requirements.map((q) => `- ${q.skill} (${q.weight === 1 ? "must" : "nice"}): ${EVIDENCE[q.evidence].label}${q.proof[0] ? `, ${q.proof.map((p) => p.label).join(", ")}` : ""}`),
      ...(r.facts.length ? ["", ...r.facts.map((f) => `- ${f.label}: ${f.note}`)] : []),
      "",
      `Portfolio: ${location.origin}`,
    ].join("\n");

  return (
    <div data-fit>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (jd.trim()) run(jd);
        }}
      >
        <label htmlFor="jd" className="hud-label mb-2 block">
          Job description
        </label>
        <textarea
          id="jd"
          value={jd}
          onChange={(e) => setJd(e.target.value)}
          maxLength={12000}
          rows={10}
          placeholder="Paste the job description here: requirements, nice-to-haves, location…"
          className="w-full resize-y border border-holo-line bg-holo/5 p-4 text-[0.95rem] leading-relaxed text-holo-strong placeholder:text-holo-dim focus:border-holo focus:shadow-[var(--glow)] focus:outline-none"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-solid" disabled={!jd.trim()}>
            Check fit
          </button>
          <button
            type="button"
            className="btn btn-line"
            onClick={() => {
              setJd(SAMPLE);
              run(SAMPLE);
            }}
          >
            Try a sample
          </button>
          <p className="text-[0.85rem] text-holo-dim">Checked in your browser. The text isn&apos;t sent or stored anywhere.</p>
        </div>
      </form>

      {report ? (
        <section id="fit-result" className="mt-10 scroll-mt-28 space-y-8" aria-live="polite" data-fit-result={report.band}>
          <div className="holo-panel rail p-5 md:p-6" data-c={BAND[report.band].c}>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
              <span className="badge" data-c={BAND[report.band].c}>
                {BAND[report.band].label}
              </span>
              {report.band !== "unclear" ? (
                <span className="hud num glow text-3xl" style={{ color: "var(--c)" }} data-fit-score>
                  {report.score}
                  <span className="text-base text-holo-dim">/100</span>
                </span>
              ) : null}
            </div>
            <p className="mt-3 max-w-[70ch] text-[1.02rem] text-holo-strong">{report.summary}</p>
            {report.band !== "unclear" ? (
              <div className="mt-4 h-2 w-full max-w-md bg-holo/10" aria-hidden>
                <div className="h-full" style={{ width: `${report.score}%`, background: "var(--c)" }} />
              </div>
            ) : null}
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                className="btn btn-line"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(plainSummary(report));
                    setCopied(true);
                  } catch {}
                }}
              >
                {copied ? "Copied" : "Copy summary"}
              </button>
              <a className="btn btn-solid" href={`mailto:${email}?subject=${encodeURIComponent(subject)}`} data-track="email">
                Email Vrushank about this role
              </a>
            </div>
          </div>

          {report.facts.length ? (
            <div>
              <h3 className="hud-label mb-3">Screening</h3>
              <ul className="grid gap-2 md:grid-cols-2" data-fit-facts>
                {report.facts.map((f) => (
                  <li key={f.label} className="flex gap-3 border border-holo-line p-3 text-[0.95rem]" data-c={f.ok === true ? "data" : f.ok === false ? "backend" : "infra"}>
                    <span className="hud mt-0.5 shrink-0" style={{ color: "var(--c)" }} aria-label={f.ok === true ? "Meets" : f.ok === false ? "Doesn't meet" : "Check"}>
                      {f.ok === true ? "✓" : f.ok === false ? "✕" : "?"}
                    </span>
                    <span>
                      <span className="font-semibold text-holo-strong">{f.label}.</span> <span className="text-holo-strong/85">{f.note}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {report.requirements.length ? (
            <div>
              <h3 className="hud-label mb-3">
                What it asks for: {report.proven} of {report.total} proven in his projects
              </h3>
              <ul className="divide-y divide-holo-line border-y border-holo-line" data-fit-reqs>
                {report.requirements.map((r) => (
                  <li key={r.skill} className="grid gap-1 py-3 md:grid-cols-[15rem_11rem_1fr] md:gap-4" data-req={r.evidence}>
                    <p className="font-semibold text-holo-strong">
                      {r.skill} <span className="hud-label ml-1 !tracking-[0.08em]">{r.weight === 1 ? "must" : "nice"}</span>
                    </p>
                    <p data-c={EVIDENCE[r.evidence].c} className="text-[0.92rem]" style={{ color: "var(--c)" }}>
                      {EVIDENCE[r.evidence].label}
                      {r.note ? <span className="mt-0.5 block text-[0.82rem] text-holo-dim">{r.note}</span> : null}
                    </p>
                    <p className="flex flex-wrap gap-x-4 gap-y-1 text-[0.92rem]">
                      {r.proof.map((p) =>
                        p.href.endsWith(".pdf") ? (
                          <a key={p.href} className="link" href={p.href} download>
                            {p.label}
                          </a>
                        ) : (
                          <Link key={p.href} className="link" href={p.href}>
                            {p.label}
                          </Link>
                        ),
                      )}
                      {r.evidence === "gap" ? <span className="text-holo-dim">Ask him; VT-3 won&apos;t claim it.</span> : null}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {report.bestProjects.length ? (
            <div>
              <h3 className="hud-label mb-3">Read these first</h3>
              <ol className="space-y-2">
                {report.bestProjects.map((p, i) => (
                  <li key={p.id} className="flex gap-3">
                    <span className="hud num text-holo-dim">{String(i + 1).padStart(2, "0")}</span>
                    <span>
                      <Link className="link font-medium" href={p.href}>
                        {p.title}
                      </Link>
                      <span className="text-holo-dim"> covers {p.hits.join(", ")}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          <p className="text-[0.85rem] text-holo-dim">
            VT-3 only scores skills and facts it recognises, from his own knowledge base. Read the rest of the description yourself, or ask him.
          </p>
        </section>
      ) : null}
    </div>
  );
}
