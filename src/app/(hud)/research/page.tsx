import type { Metadata } from "next";
import { buildView } from "@/lib/view";
import { Panel } from "@/components/hud/Panel";
import { Mission } from "@/components/hud/MissionList";
import { Evals, Limitations } from "@/components/Sections";

export const metadata: Metadata = { title: "Research", description: "Vrushank Tipnis's research: RAG data-integrity defenses and memory-informed agents for adaptive IoT, with results and lessons." };

export default function ResearchPage() {
  const view = buildView();
  const research = view.projects.filter((p) => p.kind === "research");
  return (
    <Panel code="M-04" title="Research" agent="papers, results and lessons">
      <div className="space-y-6">
        {research.map((p) => (
          <Mission key={p.id} p={p} view={view} open />
        ))}
      </div>
      <h3 className="hud-label mb-3 mt-12">Results</h3>
      <Evals view={view} />
      {view.limitations.length ? (
        <>
          <h3 className="hud-label mb-3 mt-12">What went wrong, and the fix</h3>
          <Limitations view={view} />
        </>
      ) : null}
    </Panel>
  );
}
