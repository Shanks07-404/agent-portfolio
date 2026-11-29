import { knowledge } from "@/lib/knowledge";

/** Phase 0 placeholder: proves the knowledge base loads and renders server-side. */
export default function Home() {
  const { agent, projects, tools, hero } = knowledge;
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16 font-mono text-sm">
      <pre data-testid="boot" className="whitespace-pre-wrap leading-6">
        {`AGENT  ${agent.handle}  ${agent.version}
├─ loading memory ..... ${projects.length} systems
├─ tools .............. ${tools.length} registered
├─ operator ........... ${hero.default.boot}
└─ status ............. ${agent.availability}`}
      </pre>
      <h1 className="mt-10 font-sans text-3xl font-semibold">{agent.name}</h1>
      <p className="mt-2 font-sans text-lg">{hero.default.subtitle}</p>
      <p className="mt-8 opacity-60">Phase 0 build · datasheet UI lands in Phase 1.</p>
    </main>
  );
}
