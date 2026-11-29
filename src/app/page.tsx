import { buildView } from "@/lib/view";
import { Nav } from "@/components/Nav";
import { Encounter } from "@/components/vt3/Encounter";

export default function Home() {
  const { agent } = buildView();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:p-3 focus:text-vellum">
        Skip to content
      </a>
      <Nav agent={agent} />
      <main id="main" className="mx-auto max-w-6xl px-5 md:px-8">
        <Encounter
          contact={{
            name: agent.name,
            role: agent.role,
            school: agent.education.school,
            email: agent.contact.email,
            resume: agent.contact.resume,
          }}
        />
      </main>
    </>
  );
}
