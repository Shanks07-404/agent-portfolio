import { CATEGORY_NAMES, type View } from "@/lib/view";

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
    <ol className="space-y-10">
      {view.experience.map((e) => (
        <li key={e.id} className="grid gap-2 md:grid-cols-[10rem_1fr] md:gap-8">
          <p className="w-condensed num pt-1 text-ink-soft">
            {e.period}
            {e.mode ? <span className="block">{e.mode}</span> : null}
          </p>
          <div>
            <h3 className="w-semi text-xl font-bold leading-tight">{e.role}</h3>
            <p className="font-medium">{e.org}</p>
            <ul className="mt-3 max-w-[70ch] list-[square] space-y-2 pl-5 marker:text-ink-soft">
              {e.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            {e.projects.length ? (
              <p className="mt-3 text-[0.95rem]">
                Traces:{" "}
                {e.projects.map((pid, i) => (
                  <span key={pid}>
                    {i ? ", " : ""}
                    <a className="link" href={`#project-${pid}`}>
                      {view.projectById.get(pid)?.title}
                    </a>
                  </span>
                ))}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Skills({ view }: { view: View }) {
  return (
    <div className="space-y-10">
      {view.toolsByCategory.map(([cat, tools]) => (
        <div key={cat}>
          <h3 className="w-semi mb-2 text-lg font-bold">{CATEGORY_NAMES[cat]}</h3>
          <div className="overflow-x-auto">
            <table className="spec">
              <thead>
                <tr>
                  <th scope="col" className="w-[34%]">Tool</th>
                  <th scope="col">Used in</th>
                </tr>
              </thead>
              <tbody>
                {tools.map((t) => {
                  const uses = view.usage.get(t.id) ?? [];
                  return (
                    <tr key={t.id} id={`tool-${t.id}`} data-tool={t.id} className="target:bg-sheet">
                      <th scope="row" className="font-semibold">{t.name}</th>
                      <td>
                        {uses.length ? (
                          <ul className="space-y-0.5">
                            {uses.map(({ project, label }) => (
                              <li key={project.id}>
                                <a className="link" href={`#project-${project.id}`}>
                                  {project.title}
                                </a>
                                {label ? <span className="text-ink-soft">: {label}</span> : null}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-ink-soft">Listed on CV; no public trace yet</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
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
                  <a className="link" href={`#project-${e.project}`}>{e.benchmark}</a>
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
          {l.project ? (
            <a className="link mt-3 inline-block text-[0.95rem]" href={`#project-${l.project}`}>
              {view.projectById.get(l.project)?.title}
            </a>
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
