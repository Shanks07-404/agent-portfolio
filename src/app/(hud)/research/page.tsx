import type { Metadata } from "next";
import { buildView } from "@/lib/view";
import { Panel } from "@/components/hud/Panel";
import { ProjectEntry } from "@/components/Projects";
import { Evals, Limitations } from "@/components/Sections";

export const metadata: Metadata = { title: "Research" };

export default function ResearchPage() {
  const view = buildView();
  const toolName = (id: string) => view.tools.find((t) => t.id === id)?.name ?? id;
  const research = view.projects.filter((p) => p.kind === "research");
  return (
    <Panel code="M-04" title="Research" agent="lab notes">
      <div className="space-y-6">
        {research.map((p) => (
          <ProjectEntry key={p.id} p={p} toolName={toolName} featured open />
        ))}
      </div>
      <h3 className="hud-label mb-3 mt-12">Evals</h3>
      <Evals view={view} />
      {view.limitations.length ? (
        <>
          <h3 className="hud-label mb-3 mt-12">Incident reports</h3>
          <Limitations view={view} />
        </>
      ) : null}
    </Panel>
  );
}
