import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { buildView, type View } from "@/lib/view";
import { asPersona, PERSONA_CONFIG, PERSONA_COOKIE, type Persona } from "@/lib/vt3/personas";
import { Nav } from "@/components/Nav";
import { Section } from "@/components/Section";
import { Projects } from "@/components/Projects";
import { About, Evals, Experience, Limitations, Skills, Versions } from "@/components/Sections";
import { Contact } from "@/components/Contact";
import { Dock } from "@/components/vt3/Dock";
import { Vt3Svg } from "@/components/vt3/Vt3Svg";

export const metadata: Metadata = {
  title: "Briefing: Vrushank Tipnis, ML and Agentic AI Engineer",
  description: "VT-3's briefing on Vrushank Tipnis: projects, experience, skills and research, ordered for you.",
};

type SectionId = "about" | "projects" | "experience" | "skills" | "achievements" | "failures" | "journey" | "contact";

const ORDER: Record<Persona | "default", SectionId[]> = {
  recruiter: ["projects", "experience", "achievements", "skills", "about", "journey", "failures", "contact"],
  engineer: ["projects", "skills", "experience", "failures", "achievements", "about", "journey", "contact"],
  researcher: ["projects", "achievements", "about", "skills", "experience", "journey", "failures", "contact"],
  curious: ["about", "projects", "experience", "skills", "achievements", "failures", "journey", "contact"],
  default: ["about", "projects", "experience", "skills", "achievements", "failures", "journey", "contact"],
};

function sections(view: View, persona: Persona | null): Record<SectionId, ReactNode> {
  const cfg = persona ? PERSONA_CONFIG[persona] : null;
  return {
    about: (
      <Section key="about" id="about" title="About" agentLabel="his system prompt">
        <About view={view} />
      </Section>
    ),
    projects: (
      <Section key="projects" id="projects" title="Projects" agentLabel="execution traces" intro="Open a trace for the engineering detail: goal, plan, tools and result.">
        <Projects view={view} order={cfg?.order} notes={cfg?.notes} openTraces={persona === "engineer"} />
      </Section>
    ),
    experience: (
      <Section key="experience" id="experience" title="Experience" agentLabel="episodic memory">
        <Experience view={view} />
      </Section>
    ),
    skills: (
      <Section key="skills" id="skills" title="Skills" agentLabel="tool registry" intro="Every tool links to the work where it was used.">
        <Skills view={view} />
      </Section>
    ),
    achievements: (
      <Section key="achievements" id="achievements" title="Achievements" agentLabel="evals">
        <Evals view={view} />
      </Section>
    ),
    failures: view.limitations.length ? (
      <Section key="failures" id="failures" title="Failure log" agentLabel="known limitations" intro="Things that broke, and what he changed.">
        <Limitations view={view} />
      </Section>
    ) : null,
    journey: (
      <Section key="journey" id="journey" title="Journey" agentLabel="version history">
        <Versions view={view} />
      </Section>
    ),
    contact: (
      <Section key="contact" id="contact" title="Contact" agentLabel="deployment">
        <Contact view={view} />
      </Section>
    ),
  };
}

function BriefBody({ persona, urlPersona }: { persona: Persona | null; urlPersona: Persona | null }) {
  const view = buildView();
  const cfg = persona ? PERSONA_CONFIG[persona] : null;
  const blocks = sections(view, persona);
  const tags = Object.fromEntries(view.projects.map((p) => [p.id, p.tags]));

  return (
    <>
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <header className="grid items-center gap-6 py-10 md:grid-cols-[auto_1fr] md:py-14" data-brief-persona={persona ?? "none"}>
          <Vt3Svg mode="listening" className="h-28 w-28 md:h-36 md:w-36" />
          <div>
            <p className="agent-label">Briefing prepared by VT-3{cfg ? ` for a ${cfg.label.toLowerCase()}` : ""}</p>
            <h1 className="display mt-1 text-[clamp(2.4rem,6vw,4.25rem)]">{view.agent.name}</h1>
            <p className="w-semi mt-3 max-w-2xl text-[1.2rem] font-medium leading-snug">
              {cfg ? cfg.briefIntro : "I don't know who you are yet, so here is everything in a sensible order. Tell me and I'll tailor it."}
            </p>
            <p className="mt-3 text-[0.95rem]">
              <Link className="link" href="/">
                {cfg ? `Not a ${cfg.label.toLowerCase()}? Tell VT-3` : "Tell VT-3 who you are"}
              </Link>
            </p>
          </div>
        </header>
        <main id="main">{ORDER[persona ?? "default"].map((id) => blocks[id])}</main>
        <footer className="border-t-[1.5px] border-ink py-8 pb-28 text-[0.9rem] text-ink-soft">
          Built with Next.js and deployed on Vercel. Source:{" "}
          <a className="link" href="https://github.com/Shanks07-404/agent-portfolio">
            agent-portfolio
          </a>
          .
        </footer>
      </div>
      <Dock serverPersona={persona} urlPersona={urlPersona} tags={tags} />
    </>
  );
}

/** Reads who the visitor is (tailored link first, then the cookie VT-3 set). */
async function PersonalBrief({ searchParams }: { searchParams: PageProps<"/brief">["searchParams"] }) {
  const urlPersona = asPersona((await searchParams).as);
  const cookiePersona = asPersona((await cookies()).get(PERSONA_COOKIE)?.value);
  return <BriefBody persona={urlPersona ?? cookiePersona} urlPersona={urlPersona} />;
}

export default function Brief({ searchParams }: PageProps<"/brief">) {
  const { agent } = buildView();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:p-3 focus:text-vellum">
        Skip to content
      </a>
      <Nav agent={agent} />
      {/* The static shell is the untailored briefing; the tailored one streams in. */}
      <Suspense fallback={<BriefBody persona={null} urlPersona={null} />}>
        <PersonalBrief searchParams={searchParams} />
      </Suspense>
    </>
  );
}
