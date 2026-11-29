import type { Metadata } from "next";
import { buildView } from "@/lib/view";
import { Panel } from "@/components/hud/Panel";
import { Skills } from "@/components/Sections";

export const metadata: Metadata = { title: "Skills", description: "Vrushank Tipnis's skills, grouped by area, each linked to the project where he used it." };

export default function SkillsPage() {
  const view = buildView();
  return (
    <Panel code="M-03" title="Skills" agent="grouped by area, with where each was used">
      <Skills view={view} />
    </Panel>
  );
}
