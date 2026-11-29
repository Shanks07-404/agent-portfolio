import { buildView } from "@/lib/view";
import { OG_SIZE, renderCard } from "@/lib/og";

export const alt = "Vrushank Tipnis, ML and Agentic AI Engineer. Open to internships, Summer 2027.";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const { agent } = buildView();
  const colour = { experience: "#ffb547", research: "#b9a3ff", projects: "#ff86be" } as const;
  return renderCard({
    kicker: `BITS Pilani Dubai · graduates ${agent.education.graduation}`,
    title: agent.name,
    subtitle: agent.role,
    status: agent.availability,
    facts: agent.highlights.map((h) => ({ stat: h.stat, label: h.short, color: colour[h.section] })),
  });
}
