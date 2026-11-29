import { KIND_NAMES, type View } from "@/lib/view";
import type { Project } from "@/lib/knowledge";

function Meta({ p }: { p: Project }) {
  return (
    <p className="w-condensed flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.95rem] text-ink-soft">
      <span className="part">{KIND_NAMES[p.kind]}</span>
      {p.org ? <span>{p.org}</span> : null}
      <span className="num">{p.period}</span>
      {p.award ? <span className="font-semibold text-ink">{p.award}</span> : null}
    </p>
  );
}

function Trace({ p, toolName, open }: { p: Project; toolName: (id: string) => string; open?: boolean }) {
  return (
    <details className="group mt-5 border-t border-rule pt-3" open={open}>
      <summary className="flex items-center gap-2 font-semibold">
        <span aria-hidden className="chev">›</span> Execution trace
        <span className="agent-label text-sm">goal, plan, tools, result</span>
      </summary>
      <div className="mt-4 space-y-4">
        <p className="text-[0.98rem]">{p.summary.engineer}</p>
        <dl className="grid gap-x-6 gap-y-3 text-[0.98rem] sm:grid-cols-[7rem_1fr]">
          <dt className="w-condensed font-semibold">Goal</dt>
          <dd>{p.trace.goal}</dd>
          <dt className="w-condensed font-semibold">Plan</dt>
          <dd>
            <ol className="space-y-1">
              {p.trace.plan.map((s, i) => (
                <li key={s} className="flex gap-3">
                  <span className="num w-condensed w-4 shrink-0 text-ink-soft">{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </dd>
          <dt className="w-condensed font-semibold">Tools</dt>
          <dd className="flex flex-wrap gap-1.5">
            {p.trace.tools.map((t) => (
              <a key={t} href={`#tool-${t}`} className="part hover:bg-ink hover:text-vellum">
                {toolName(t)}
              </a>
            ))}
          </dd>
          <dt className="w-condensed font-semibold">Result</dt>
          <dd className="font-medium">{p.trace.result}</dd>
        </dl>
      </div>
    </details>
  );
}

function Links({ p }: { p: Project }) {
  const entries = Object.entries(p.links).filter(([, v]) => v) as [string, string][];
  if (!entries.length) return null;
  const label: Record<string, string> = { repo: "Source on GitHub", demo: "Live demo", paper: "Paper", video: "Video" };
  return (
    <p className="mt-4 flex flex-wrap gap-x-5">
      {entries.map(([k, href]) => (
        <a key={k} className="link font-medium" href={href}>
          {label[k] ?? k}
        </a>
      ))}
    </p>
  );
}

export function ProjectEntry({
  p,
  toolName,
  featured,
  note,
  open,
}: {
  p: Project;
  toolName: (id: string) => string;
  featured?: boolean;
  note?: string;
  open?: boolean;
}) {
  return (
    <article id={`project-${p.id}`} data-project={p.id} className={`relative bg-sheet/60 p-5 md:p-6 ${featured ? "sheet-frame" : "border-[1.5px] border-ink"}`}>
      {note ? (
        <p className="hand mb-3 border-l-2 border-redline pl-3 text-[1.02rem] leading-snug text-redline" data-vt3-note>
          VT-3: {note}
        </p>
      ) : null}
      <Meta p={p} />
      <h3 className={`w-semi mt-3 font-bold leading-tight ${featured ? "text-2xl md:text-[1.75rem]" : "text-xl"}`}>{p.title}</h3>
      <p className="mt-2 max-w-[65ch]">{p.summary.recruiter}</p>
      <Links p={p} />
      <Trace p={p} toolName={toolName} open={open} />
    </article>
  );
}

export function Projects({
  view,
  order = [],
  notes = {},
  openTraces = false,
}: {
  view: View;
  order?: string[];
  notes?: Record<string, string>;
  openTraces?: boolean;
}) {
  const toolName = (id: string) => view.tools.find((t) => t.id === id)?.name ?? id;
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length + view.projects.findIndex((p) => p.id === id));
  const sorted = [...view.projects].sort((a, b) => rank(a.id) - rank(b.id));
  const [featured, rest] = [sorted.slice(0, 3), sorted.slice(3)];
  return (
    <div className="space-y-8" data-slot="projects">
      <div className="space-y-8">
        {featured.map((p) => (
          <ProjectEntry key={p.id} p={p} toolName={toolName} featured note={notes[p.id]} open={openTraces} />
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        {rest.map((p) => (
          <ProjectEntry key={p.id} p={p} toolName={toolName} note={notes[p.id]} />
        ))}
      </div>
    </div>
  );
}
