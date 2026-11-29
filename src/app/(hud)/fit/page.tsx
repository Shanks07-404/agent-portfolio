import type { Metadata } from "next";
import { buildView } from "@/lib/view";
import { buildKB } from "@/lib/vt3/kb";
import { Panel } from "@/components/hud/Panel";
import { FitCheck } from "@/components/hud/FitCheck";

export const metadata: Metadata = {
  title: "Fit check",
  description: "Paste a job description and see how Vrushank Tipnis fits it: each requested skill matched to the project that proves it, with gaps stated plainly.",
};

export default function FitPage() {
  const view = buildView();
  return (
    <Panel code="M-06" title="Fit check" agent="paste a job description">
      <FitCheck kb={buildKB(view)} email={view.agent.contact.email} />
    </Panel>
  );
}
