import type { View } from "@/lib/view";
import { Pinout } from "./Pinout";

function BootLine({ i, k, v }: { i: number; k: string; v: string }) {
  return (
    <li className="boot-line flex items-baseline gap-2" style={{ ["--i" as string]: i }}>
      <span className="shrink-0">{k}</span>
      <span aria-hidden className="mb-1 flex-1 border-b border-dotted border-ink/40" />
      <span className="text-right font-semibold">{v}</span>
    </li>
  );
}

export function Hero({ view }: { view: View }) {
  const { agent, hero, projects, tools, experience } = view;
  const lines: [string, string][] = [
    ["memory", `${projects.length} systems, ${experience.length} roles`],
    ["tools", `${tools.length} registered`],
    ["operator", hero.default.boot],
    ["status", agent.availability],
  ];

  return (
    <header id="top" className="grid items-center gap-10 py-12 md:py-16 lg:grid-cols-12">
      <div className="lg:col-span-6">
        <h1 className="display text-[clamp(3.2rem,9vw,6.5rem)]">
          Vrushank
          <br />
          Tipnis
        </h1>
        <p className="w-semi mt-6 max-w-xl text-[1.35rem] leading-snug font-medium" data-slot="hero-subtitle">
          {hero.default.subtitle}
        </p>
        <p className="mt-3 text-ink-soft">
          {agent.education.degree}, {agent.education.school}. Based in {agent.location}.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <a className="btn btn-solid" href={`mailto:${agent.contact.email}`}>
            Email me
          </a>
          <a className="btn btn-line" href={agent.contact.resume} download>
            Download CV
          </a>
        </div>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[0.95rem]">
          <a className="link" href={agent.contact.github}>
            GitHub
          </a>
          {agent.contact.linkedin ? (
            <a className="link" href={agent.contact.linkedin}>
              LinkedIn
            </a>
          ) : null}
          <span className="text-ink-soft">{agent.contact.email}</span>
        </p>

        <div className="sheet-frame mt-10 max-w-xl bg-sheet/70 p-4" aria-label="Agent status">
          <p className="boot-line w-condensed flex items-center justify-between font-semibold" style={{ ["--i" as string]: 0 }}>
            <span>
              agent {agent.handle} {agent.version}
              <span aria-hidden className="boot-cursor ml-1">▍</span>
            </span>
            <button type="button" className="boot-skip link text-sm font-normal" data-boot-skip>
              Skip intro
            </button>
          </p>
          <ul className="w-condensed num mt-2 space-y-1 text-[0.95rem]">
            {lines.map(([k, v], i) => (
              <BootLine key={k} i={i + 1} k={k} v={v} />
            ))}
          </ul>
        </div>
      </div>

      <div className="lg:col-span-6">
        <Pinout tools={tools} version={agent.version} />
      </div>
    </header>
  );
}
