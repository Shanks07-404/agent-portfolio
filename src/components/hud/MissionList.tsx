import { KIND_NAMES, type View } from "@/lib/view";
import type { Project } from "@/lib/knowledge";
import { PERSONA_CONFIG, PERSONAS } from "@/lib/vt3/personas";
import { MissionTuner } from "./MissionTuner";

/**
 * One static list, tuned before first paint: an inline script puts the
 * visitor's persona on <html>, and CSS reorders missions and reveals VT-3's
 * notes for that persona. No server round-trip, no layout swap.
 */
function orderFor(view: View, order: string[]) {
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length + view.projects.findIndex((p) => p.id === id));
  return Object.fromEntries(view.projects.map((p) => [p.id, rank(p.id)]));
}

function Mission({ p, toolName, style }: { p: Project; toolName: (id: string) => string; style: React.CSSProperties }) {
  const entries = Object.entries(p.links).filter(([, v]) => v) as [string, string][];
  return (
    <article id={`project-${p.id}`} data-project={p.id} style={style} className="mission holo-panel p-5 md:p-6">
      <p data-pin-note hidden className="hud mb-3 border-l-2 border-amber pl-3 text-[0.8rem] uppercase tracking-[0.12em] text-amber" />
      {PERSONAS.map((persona) =>
        PERSONA_CONFIG[persona].notes[p.id] ? (
          <p key={persona} data-note-for={persona} className="vt3-note hud mb-3 border-l-2 border-amber pl-3 text-[0.8rem] uppercase tracking-[0.12em] text-amber">
            VT-3: {PERSONA_CONFIG[persona].notes[p.id]}
          </p>
        ) : null,
      )}
      <p className="hud flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.75rem] uppercase tracking-[0.12em] text-holo-dim">
        <span className="part">{KIND_NAMES[p.kind]}</span>
        {p.org ? <span>{p.org}</span> : null}
        <span className="num">{p.period}</span>
        {p.award ? <span className="text-amber">{p.award}</span> : null}
      </p>
      <h3 className="hud glow mt-3 text-[1.35rem] font-semibold leading-tight tracking-[0.03em] text-holo-strong md:text-2xl">{p.title}</h3>
      <p className="mt-2 max-w-[65ch] text-holo-strong/90">{p.summary.recruiter}</p>
      {entries.length ? (
        <p className="mt-3 flex flex-wrap gap-x-5">
          {entries.map(([k, href]) => (
            <a key={k} className="link" href={href}>
              {k === "repo" ? "Source on GitHub" : k === "demo" ? "Live demo" : k === "paper" ? "Paper" : "Video"}
            </a>
          ))}
        </p>
      ) : null}
      <details className="mt-4 border-t border-holo-line pt-3">
        <summary className="hud flex items-center gap-2 text-[0.8rem] uppercase tracking-[0.14em] text-holo">
          <span aria-hidden className="chev">›</span> Execution trace
        </summary>
        <div className="mt-4 space-y-4">
          <p className="text-[0.98rem]">{p.summary.engineer}</p>
          <dl className="grid gap-x-6 gap-y-3 text-[0.95rem] sm:grid-cols-[6rem_1fr]">
            <dt className="hud-label pt-0.5">Goal</dt>
            <dd>{p.trace.goal}</dd>
            <dt className="hud-label pt-0.5">Plan</dt>
            <dd>
              <ol className="space-y-1">
                {p.trace.plan.map((s, i) => (
                  <li key={s} className="flex gap-3">
                    <span className="hud num w-4 shrink-0 text-holo-dim">{i + 1}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            </dd>
            <dt className="hud-label pt-0.5">Tools</dt>
            <dd className="flex flex-wrap gap-1.5">
              {p.trace.tools.map((t) => (
                <a key={t} href={`/skills#tool-${t}`} className="part hover:bg-holo hover:text-bg">
                  {toolName(t)}
                </a>
              ))}
            </dd>
            <dt className="hud-label pt-0.5">Result</dt>
            <dd className="text-holo">{p.trace.result}</dd>
          </dl>
        </div>
      </details>
    </article>
  );
}

export function MissionList({ view }: { view: View }) {
  const toolName = (id: string) => view.tools.find((t) => t.id === id)?.name ?? id;
  const ranks = Object.fromEntries(PERSONAS.map((p) => [p, orderFor(view, PERSONA_CONFIG[p].order)]));
  const tags = Object.fromEntries(view.projects.map((p) => [p.id, p.tags]));
  return (
    <>
      <p className="hud-label mb-5">
        <span className="persona-badge text-amber" />
      </p>
      <div className="grid gap-5 lg:grid-cols-2" data-missions>
        {view.projects.map((p, i) => (
          <Mission
            key={p.id}
            p={p}
            toolName={toolName}
            style={
              {
                "--o-none": i,
                "--o-recruiter": ranks.recruiter[p.id],
                "--o-engineer": ranks.engineer[p.id],
                "--o-researcher": ranks.researcher[p.id],
                "--o-curious": ranks.curious[p.id],
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <MissionTuner tags={tags} />
    </>
  );
}
