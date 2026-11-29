import type { Metadata } from "next";
import { buildView } from "@/lib/view";
import { Panel } from "@/components/hud/Panel";
import { MissionList } from "@/components/hud/MissionList";

export const metadata: Metadata = { title: "Projects", description: "Projects by Vrushank Tipnis: industry work, research, hackathon wins and his own tools, each with how it was built." };

export default function ProjectsPage() {
  return (
    <Panel code="M-01" title="Projects" agent="what he has built">
      <MissionList view={buildView()} />
    </Panel>
  );
}
