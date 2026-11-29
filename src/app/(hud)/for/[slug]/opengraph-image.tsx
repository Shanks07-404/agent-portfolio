import { knowledge } from "@/lib/knowledge";
import { OG_SIZE, renderCard } from "@/lib/og";

export const alt = "A briefing from VT-3, the personal agent of Vrushank Tipnis";
export const size = OG_SIZE;
export const contentType = "image/png";

export { generateStaticParams } from "./page";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = Object.hasOwn(knowledge.companies, slug) && knowledge.companies[slug].active ? knowledge.companies[slug] : null;
  const { agent } = knowledge;
  if (!c) return renderCard({ kicker: "VT-3", title: agent.name, subtitle: agent.role, status: agent.availability });
  return renderCard({
    kicker: `${agent.name} · prepared for ${c.company}`,
    title: c.roleTitle,
    subtitle: c.why.length > 120 ? `${c.why.slice(0, 117)}…` : c.why,
    status: agent.availability,
  });
}
