import type { Metadata } from "next";
import { buildView } from "@/lib/view";
import { Panel } from "@/components/hud/Panel";
import { Experience } from "@/components/Sections";

export const metadata: Metadata = { title: "Experience", description: "Vrushank Tipnis's internships across AI, machine learning and data science, with the tools and projects from each." };

export default function ExperiencePage() {
  const view = buildView();
  return (
    <Panel code="M-02" title="Experience" agent="internships, most recent first">
      <Experience view={view} />
    </Panel>
  );
}
