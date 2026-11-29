import { KIND_NAMES, type View } from "@/lib/view";
import type { Project } from "@/lib/knowledge";
import { PERSONA_CONFIG, PERSONAS } from "@/lib/vt3/personas";
import { MissionTuner } from "./MissionTuner";
import { KindFilter } from "./KindFilter";
import { KindBadge, ToolChip } from "@/components/ui/Tags";

function kindCounts(view: View) {
  const order: Project["kind"][] = ["work", "research", "personal", "hackathon"];
  return order
    .map((k) => ({ kind: k, label: KIND_NAMES[k], n: view.projects.filter((p) => p.kind === k).length }))
    .filter((k) => k.n > 0);
}

/**
 * One static list, tuned before first paint: an inline script puts the
 * visitor's persona on <html>, and CSS reorders missions and reveals VT-3's
 * notes for that persona. No server round-trip, no layout swap.
 */
function orderFor(view: View, order: string[]) {
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length + view.projects.findIndex((p) => p.id === id));
  return Object.fromEntries(view.projects.map((p) => [p.id, rank(p.id)]));
}

export function Mission({ p, view, style, open }: { p: Project; view: View; style?: React.CSSProperties; open?: boolean }) {
  const entries = Object.entries(p.links).filter(([, v]) => v) as [string, string][];
  return (
    <article id={`project-${p.id}`} data-project={p.id} data-c={p.kind} style={style} className="mission rail holo-panel scroll-mt-28 p-5 md:p-6">
      <p data-pin-note hidden className="hud mb-3 border-l-2 border-amber pl-3 text-[0.8rem] uppercase tracking-[0.12em] text-amber" />
      {PERSONAS.map((persona) =>
        PERSONA_CONFIG[persona].notes[p.id] ? (
          <p key={persona} data-note-for={persona} className="vt3-note hud mb-3 border-l-2 border-amber pl-3 text-[0.8rem] uppercase tracking-[0.12em] text-amber">
            VT-3: {PERSONA_CONFIG[persona].notes[p.id]}
          </p>
        ) : null,
      )}
      <p className="hud flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.78rem] uppercase tracking-[0.1em] text-holo-dim">
        <KindBadge kind={p.kind} />
        {p.org ? <span>{p.org}</span> : null}
        <span className="num">{p.period}</span>
        {p.award ? <span className="text-amber">{p.award}</span> : null}
      </p>
      <h3 className="hud glow mt-3 text-[1.35rem] font-semibold leading-tight tracking-[0.03em] text-holo-strong md:text-2xl">{p.title}</h3>
      <p className="mt-2 max-w-[65ch] text-holo-strong/90">{p.summary.recruiter}</p>
      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Tools used">
        {p.trace.tools.map((t) => (
          <ToolChip key={t} id={t} view={view} />
        ))}
      </div>
      {entries.length ? (
        <p className="mt-3 flex flex-wrap gap-x-5">
          {entries.map(([k, href]) => (
            <a key={k} className="link" href={href}>
              {k === "repo" ? "Source on GitHub" : k === "demo" ? "Live demo" : k === "paper" ? "Paper" : "Video"}
            </a>
          ))}
        </p>
      ) : null}
      <details className="mt-4 border-t border-holo-line pt-3" open={open}>
        <summary className="hud flex items-center gap-2 text-[0.8rem] uppercase tracking-[0.14em] text-holo">
          <span aria-hidden className="chev">›</span> How it was built
        </summary>
        <div className="mt-4 space-y-4">
          <p className="text-[0.98rem]">{p.summary.engineer}</p>
          <dl className="grid gap-x-6 gap-y-3 text-[0.95rem] sm:grid-cols-[6rem_1fr]">
            <dt className="hud-label pt-0.5">Goal</dt>
            <dd>{p.trace.goal}</dd>
            <dt className="hud-label pt-0.5">Steps</dt>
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
            <dt className="hud-label pt-0.5">Result</dt>
            <dd style={{ color: "var(--c)" }}>{p.trace.result}</dd>
          </dl>
        </div>
      </details>
    </article>
  );
}

export function MissionList({ view }: { view: View }) {
  const ranks = Object.fromEntries(PERSONAS.map((p) => [p, orderFor(view, PERSONA_CONFIG[p].order)]));
  const tags = Object.fromEntries(view.projects.map((p) => [p.id, p.tags]));
  return (
    <>
      <p className="hud-label mb-5">
        <span className="persona-badge text-amber" />
      </p>
      <KindFilter counts={kindCounts(view)} />
      <div className="grid gap-5 lg:grid-cols-2" data-missions>
        {view.projects.map((p, i) => (
          <Mission
            key={p.id}
            p={p}
            view={view}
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
