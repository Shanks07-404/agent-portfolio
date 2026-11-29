import Link from "next/link";
import type { View } from "@/lib/view";
import { MODULES } from "./modules";

/** Who VT-3 works for, and the shortest route to him. */
export function Principal({ view }: { view: View }) {
  const { agent } = view;
  const counts: Record<string, number> = {
    projects: view.projects.length,
    experience: view.experience.length,
    skills: view.tools.length,
    research: view.projects.filter((p) => p.kind === "research").length,
  };
  return (
    <div className="space-y-4">
      <div className="holo-panel p-5">
        <p className="hud-label">VT-3 works for</p>
        <h1 className="hud glow mt-2 text-[1.9rem] font-semibold leading-tight tracking-[0.04em] text-holo-strong">{agent.name}</h1>
        <p className="mt-1 text-holo">{agent.role}</p>
        <dl className="mt-3 space-y-1 text-[0.92rem]" data-facts>
          <div className="flex gap-2">
            <dt className="sr-only">Education</dt>
            <dd className="text-holo-strong/90">
              {agent.education.degree}, {agent.education.school}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-holo-dim">Graduates</dt>
            <dd className="text-holo-strong/90">{agent.education.graduation}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-holo-dim">Location</dt>
            <dd className="text-holo-strong/90">
              {agent.location}. {agent.workRights}.
            </dd>
          </div>
        </dl>
        <p className="hud mt-4 flex items-center gap-2 text-[0.8rem] uppercase tracking-[0.14em] text-amber">
          <span className="size-2 rotate-45 bg-amber" /> {agent.availability}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <a className="btn btn-solid" href={`mailto:${agent.contact.email}`} data-track="email">
            Email him
          </a>
          <a className="btn btn-line" href={agent.contact.resume} download data-track="cv">
            CV
          </a>
        </div>
        <Link href="/fit" className="mt-4 inline-flex items-center gap-2 text-[0.92rem] text-amber hover:underline hover:underline-offset-[3px]" data-fit-link>
          <span aria-hidden>◆</span> Hiring? Check his fit against your job description
        </Link>
        <p className="mt-3 flex gap-5 text-[0.9rem]">
          <a className="link" href={agent.contact.github}>
            GitHub
          </a>
          {agent.contact.linkedin ? (
            <a className="link" href={agent.contact.linkedin}>
              LinkedIn
            </a>
          ) : null}
        </p>
      </div>

      <nav aria-label="Modules list" className="holo-panel p-5">
        <p className="hud-label">Explore</p>
        <ul className="mt-3 space-y-1">
          {MODULES.map((m) => (
            <li key={m.id}>
              <Link href={m.href} className="hud group flex items-center gap-3 py-1 text-[0.85rem] uppercase tracking-[0.14em] text-holo hover:text-holo-strong">
                <span className="text-holo-dim">{m.code}</span>
                <span>{m.label}</span>
                <span className="mb-1 flex-1 border-b border-dotted border-holo-line" />
                <span className="num text-holo-dim">{counts[m.id] ?? "›"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
