import type { Metadata } from "next";
import { buildView } from "@/lib/view";
import { Panel } from "@/components/hud/Panel";
import { Experience } from "@/components/Sections";

export const metadata: Metadata = { title: "Experience" };

export default function ExperiencePage() {
  const view = buildView();
  return (
    <Panel code="M-02" title="Experience" agent="internships, most recent first">
      <Experience view={view} />
    </Panel>
  );
}
