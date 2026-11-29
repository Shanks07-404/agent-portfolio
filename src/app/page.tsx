import { buildView } from "@/lib/view";
import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { BootSkip } from "@/components/BootSkip";
import { Section } from "@/components/Section";
import { Projects } from "@/components/Projects";
import { About, Evals, Experience, Limitations, Skills, Versions } from "@/components/Sections";
import { Contact } from "@/components/Contact";

export default function Home() {
  const view = buildView();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:p-3 focus:text-vellum">
        Skip to content
      </a>
      <Nav agent={view.agent} />
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <Hero view={view} />
        <main id="main">
          <Section id="about" title="About" agentLabel="system prompt">
            <About view={view} />
          </Section>
          <Section id="projects" title="Projects" agentLabel="execution traces" intro="Open a trace for the engineering detail: goal, plan, tools and result.">
            <Projects view={view} />
          </Section>
          <Section id="experience" title="Experience" agentLabel="episodic memory">
            <Experience view={view} />
          </Section>
          <Section id="skills" title="Skills" agentLabel="tool registry" intro="Every tool links to the work where it was used.">
            <Skills view={view} />
          </Section>
          <Section id="achievements" title="Achievements" agentLabel="evals">
            <Evals view={view} />
          </Section>
          {view.limitations.length ? (
            <Section id="failures" title="Failure log" agentLabel="known limitations" intro="Things that broke, and what I changed.">
              <Limitations view={view} />
            </Section>
          ) : null}
          <Section id="journey" title="Journey" agentLabel="version history">
            <Versions view={view} />
          </Section>
          <Section id="contact" title="Contact" agentLabel="deployment">
            <Contact view={view} />
          </Section>
        </main>
        <footer className="border-t-[1.5px] border-ink py-8 text-[0.9rem] text-ink-soft">
          Built with Next.js and deployed on Vercel. Source:{" "}
          <a className="link" href="https://github.com/Shanks07-404/agent-portfolio">agent-portfolio</a>.
        </footer>
      </div>
      <BootSkip />
    </>
  );
}
