import type { Metadata } from "next";
import { buildView } from "@/lib/view";
import { Panel } from "@/components/hud/Panel";
import { Experience, Versions } from "@/components/Sections";

export const metadata: Metadata = { title: "Experience" };

export default function ExperiencePage() {
  const view = buildView();
  return (
    <Panel code="M-02" title="Experience" agent="service record">
      <Experience view={view} />
      <h3 className="hud-label mb-5 mt-12">Version history</h3>
      <Versions view={view} />
    </Panel>
  );
}
