import type { Metadata } from "next";
import { knowledge } from "@/lib/knowledge";
import "./quick.css";

export const metadata: Metadata = {
  title: "Quick view",
  description: "Vrushank Tipnis, AI/ML engineer: experience, research, projects and skills on one page.",
};

const SKILL_GROUPS: [string, string][] = [
  ["agents", "AI and agents"],
  ["ml", "Machine learning"],
  ["data", "Data"],
  ["backend", "Backend"],
  ["frontend", "Frontend"],
  ["language", "Languages"],
  ["infra", "Tools"],
];

// When the loft shows this page in its pop-up, hide the "back to the loft" link and send site links to the top window.
const frameScript = `try{if(window.top!==window.self)document.documentElement.dataset.embed="1"}catch(e){document.documentElement.dataset.embed="1"}`;

export default function QuickView() {
  const { agent, experience, projects, tools } = knowledge;
  const c = agent.contact;
  const research = projects.filter((p) => p.kind === "research");
  const built = projects.filter((p) => p.kind === "personal" || p.kind === "hackathon");
  const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

  return (
    <div className="qv-page">
      <script dangerouslySetInnerHTML={{ __html: frameScript }} />
      <main className="qv-sheet">
        <a className="qv-back" href="/">Back to the loft</a>

        <header className="qv-head">
          <h1>{agent.name}</h1>
          <p className="qv-role">{agent.role}</p>
          <p className="qv-line">{agent.systemPrompt[0]}</p>
          <p className="qv-meta">
            {agent.location} <span aria-hidden>/</span> {agent.education.degree}, {agent.education.school} <span aria-hidden>/</span> {agent.workRights}
          </p>
          <div className="qv-actions">
            <a className="qv-primary" href={c.resume} download data-track="cv">Download CV</a>
            <a href={`mailto:${c.email}`}>Email</a>
            {c.linkedin && <a href={c.linkedin} {...ext}>LinkedIn</a>}
            <a href={c.github} {...ext}>GitHub</a>
          </div>
        </header>

        <ul className="qv-highlights" aria-label="At a glance">
          {agent.highlights.map((h) => (
            <li key={h.label}><b>{h.stat}</b> {h.label}</li>
          ))}
        </ul>

        <section className="qv-section" aria-labelledby="qv-exp">
          <h2 id="qv-exp">Experience</h2>
          {experience.map((e) => (
            <article key={e.id} className="qv-item">
              <div className="qv-itemHead">
                <h3>{e.role} <span>· {e.org}</span></h3>
                <p className="qv-when">{e.period}</p>
              </div>
              <ul>{e.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
            </article>
          ))}
        </section>

        <section className="qv-section" aria-labelledby="qv-res">
          <h2 id="qv-res">Research</h2>
          {research.map((p) => (
            <article key={p.id} className="qv-item">
              <div className="qv-itemHead">
                <h3>{p.title}</h3>
                <p className="qv-when">{p.period}</p>
              </div>
              <p>{p.summary.recruiter}</p>
              <p className="qv-detail">{p.summary.engineer}</p>
              {p.trace.result && <p className="qv-result">{p.trace.result}</p>}
            </article>
          ))}
        </section>

        <section className="qv-section" aria-labelledby="qv-proj">
          <h2 id="qv-proj">Projects</h2>
          <div className="qv-grid">
            {built.map((p) => (
              <article key={p.id} className="qv-project">
                <h3>{p.title}</h3>
                <p className="qv-when">{p.kind === "hackathon" ? p.org : p.period}</p>
                <p>{p.oneLiner}</p>
                {p.kind === "hackathon" && p.trace.result && <p className="qv-award">{p.trace.result}</p>}
                {p.links?.repo && <a href={p.links.repo} {...ext}>Code on GitHub</a>}
              </article>
            ))}
          </div>
        </section>

        <section className="qv-section" aria-labelledby="qv-skills">
          <h2 id="qv-skills">Skills</h2>
          <dl className="qv-skills">
            {SKILL_GROUPS.map(([cat, label]) => {
              const names = tools.filter((t) => t.category === cat).map((t) => t.name);
              return names.length ? (
                <div key={cat}><dt>{label}</dt><dd>{names.join(", ")}</dd></div>
              ) : null;
            })}
            {agent.alsoOnCV.length > 0 && <div><dt>Also</dt><dd>{agent.alsoOnCV.join(", ")}</dd></div>}
          </dl>
        </section>

        <section className="qv-section" aria-labelledby="qv-edu">
          <h2 id="qv-edu">Education</h2>
          <article className="qv-item">
            <div className="qv-itemHead">
              <h3>{agent.education.degree} <span>· {agent.education.school}</span></h3>
              <p className="qv-when">{agent.education.period}</p>
            </div>
            <p>{agent.availability}.</p>
          </article>
        </section>

        <footer className="qv-foot">
          <a href={c.resume} download data-track="cv">Download CV</a>
          <a href="/ask" target="_top">Ask VT-3, his agent</a>
          <a className="qv-backFoot" href="/">Walk around the loft</a>
        </footer>
      </main>
    </div>
  );
}
