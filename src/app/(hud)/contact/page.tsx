import type { Metadata } from "next";
import { buildView } from "@/lib/view";
import { Panel } from "@/components/hud/Panel";
import { About } from "@/components/Sections";
import { Contact } from "@/components/Contact";
import { AgentAccess } from "@/components/AgentAccess";

export const metadata: Metadata = { title: "Contact", description: "Reach Vrushank Tipnis, ML and agentic AI engineer, open to internships in Summer 2027." };

export default function ContactPage() {
  const view = buildView();
  return (
    <Panel code="M-05" title="Contact" agent="email is fastest">
      <About view={view} />
      <div className="mt-10">
        <Contact view={view} />
      </div>
      <AgentAccess />
    </Panel>
  );
}
