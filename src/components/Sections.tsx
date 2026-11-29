import { CATEGORY_NAMES, KIND_NAMES, type View } from "@/lib/view";
import { ProjectLink, ToolChip } from "@/components/ui/Tags";

export function About({ view }: { view: View }) {
  return (
    <div className="max-w-[62ch] space-y-4 text-[1.2rem] leading-relaxed">
      {view.agent.systemPrompt.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

export function Experience({ view }: { view: View }) {
  return (
    <ol className="space-y-12">
      {view.experience.map((e) => {
        const linked = e.projects.map((pid) => view.projectById.get(pid)).filter((p) => !!p);
        const stack = [...new Set(linked.flatMap((p) => p.trace.tools))];
        return (
          <li key={e.id} data-experience={e.id} data-c="work" className="rail grid gap-2 pl-5 md:grid-cols-[10rem_1fr] md:gap-8">
            <div className="pt-1">
              <p className="num text-holo">{e.period}</p>
              {e.mode ? <p className="text-holo-dim">{e.mode}</p> : null}
            </div>
            <div>
              <h3 className="hud text-[1.3rem] font-semibold leading-tight tracking-[0.03em] text-holo-strong">{e.role}</h3>
              <p className="mt-0.5 font-medium" style={{ color: "var(--c)" }}>{e.org}</p>
              <ul className="mt-3 max-w-[70ch] list-[square] space-y-2 pl-5 marker:text-holo-dim">
                {e.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              {stack.length ? (
                <div className="mt-4">
                  <p className="hud-label mb-2">Used</p>
                  <div className="flex flex-wrap gap-1.5">
                    {stack.map((t) => (
                      <ToolChip key={t} id={t} view={view} />
                    ))}
                  </div>
                </div>
              ) : null}
              {linked.length ? (
                <div className="mt-4">
                  <p className="hud-label mb-2">Projects from this role</p>
                  <ul className="flex flex-wrap gap-x-6 gap-y-1">
                    {linked.map((p) => (
                      <li key={p.id}>
                        <ProjectLink p={p} />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Skills({ view }: { view: View }) {
  return (
    <div>
      {/* Legend: what each colour means, and a jump to that group. */}
      <nav aria-label="Skill categories" className="flex flex-wrap gap-2" data-skill-legend>
        {view.toolsByCategory.map(([cat, tools]) => (
          <a key={cat} href={`#cat-${cat}`} data-c={cat} className="chip !text-[0.8rem]">
            {CATEGORY_NAMES[cat]} <span className="num opacity-70">{tools.length}</span>
          </a>
        ))}
      </nav>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.85rem] text-holo-dim" data-kind-key>
        <span>Square next to a project = its type:</span>
        {(["work", "research", "personal", "hackathon"] as const).map((k) => (
          <span key={k} data-c={k} className="inline-flex items-center gap-1.5">
            <span className="swatch !size-2" aria-hidden />
            {KIND_NAMES[k]}
          </span>
        ))}
      </p>

      <div className="mt-10 space-y-12">
        {view.toolsByCategory.map(([cat, tools]) => (
          <section key={cat} id={`cat-${cat}`} data-c={cat} data-skill-cat={cat} className="rail scroll-mt-28 pl-5">
            <h3 className="hud flex items-center gap-3 text-[1.15rem] font-semibold tracking-[0.06em]" style={{ color: "var(--c)" }}>
              <span className="swatch" aria-hidden /> {CATEGORY_NAMES[cat]}
              <span className="hud-label !tracking-[0.12em]">{tools.length} tools</span>
            </h3>
            <ul className="mt-4 divide-y divide-holo-line border-y border-holo-line">
              {tools.map((t) => {
                const uses = view.usage.get(t.id) ?? [];
                return (
                  <li key={t.id} id={`tool-${t.id}`} data-tool={t.id} className="grid scroll-mt-28 gap-1 py-3 target:bg-[color-mix(in_oklab,var(--c)_10%,transparent)] md:grid-cols-[14rem_1fr] md:gap-6">
                    <p className="font-semibold" style={{ color: "var(--c)" }}>{t.name}</p>
                    {uses.length ? (
                      <ul className="space-y-1 text-[0.95rem]">
                        {uses.map(({ project, label }) => (
                          <li key={project.id}>
                            <ProjectLink p={project} />
                            {label ? <span className="text-holo-dim">: {label}</span> : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[0.95rem] text-holo-dim">On his CV; no public project shows it yet.</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

export function Evals({ view }: { view: View }) {
  return (
    <div className="overflow-x-auto">
      <table className="spec">
        <thead>
          <tr>
            <th scope="col">Benchmark</th>
            <th scope="col">Result</th>
            <th scope="col" className="hidden md:table-cell">Context</th>
          </tr>
        </thead>
        <tbody>
          {view.evals.map((e) => (
            <tr key={e.benchmark}>
              <th scope="row" className="font-normal">
                {e.project ? (
                  <a className="link" href={`/projects#project-${e.project}`}>{e.benchmark}</a>
                ) : (
                  e.benchmark
                )}
                <span className="mt-1 block text-[0.9rem] text-ink-soft md:hidden">{e.context}</span>
              </th>
              <td className="w-semi num font-bold">{e.score}</td>
              <td className="hidden text-ink-soft md:table-cell">{e.context}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Limitations({ view }: { view: View }) {
  return (
    <ul className="grid gap-6 md:grid-cols-2">
      {view.limitations.map((l) => (
        <li key={l.title} className="border-l-[3px] border-redline bg-sheet/60 p-5">
          <h3 className="w-semi text-lg font-bold leading-tight">{l.title}</h3>
          <dl className="mt-3 space-y-2 text-[0.98rem]">
            <div>
              <dt className="hand inline text-redline">symptom </dt>
              <dd className="inline">{l.symptom}</dd>
            </div>
            <div>
              <dt className="hand inline text-redline">fix </dt>
              <dd className="inline">{l.fix}</dd>
            </div>
          </dl>
          {l.project && view.projectById.get(l.project) ? (
            <p className="mt-3 text-[0.95rem]">
              <ProjectLink p={view.projectById.get(l.project)!} />
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function Versions({ view }: { view: View }) {
  return (
    <ol className="relative space-y-8 border-l-[1.5px] border-ink pl-8">
      {[...view.versions].reverse().map((v, i) => (
        <li key={v.version} className="relative">
          <span
            aria-hidden
            className={`absolute -left-[2.45rem] top-1.5 size-4 border-[1.5px] border-ink ${i === 0 ? "bg-ink" : "bg-vellum"}`}
          />
          <p className="w-condensed num text-ink-soft">{v.period}</p>
          <h3 className="w-semi text-xl font-bold">
            {v.version}, {v.name}
          </h3>
          <p className="mt-1 max-w-[62ch]">{v.summary}</p>
        </li>
      ))}
    </ol>
  );
}
