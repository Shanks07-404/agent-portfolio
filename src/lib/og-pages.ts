import { buildView, CATEGORY_NAMES } from "@/lib/view";
import type { Card } from "@/lib/og";

/** What each module's preview card says. Counts come from the knowledge base. */
export function moduleCard(id: "projects" | "experience" | "skills" | "research" | "contact"): Card {
  const v = buildView();
  const { agent } = v;
  const base = { status: agent.availability };
  switch (id) {
    case "projects": {
      const n = (k: string) => v.projects.filter((p) => p.kind === k).length;
      return {
        ...base,
        kicker: "Projects",
        title: "What he has built",
        subtitle: `${v.projects.length} projects across industry, research, hackathons and his own tools.`,
        facts: [
          { stat: String(n("work")), label: "industry", color: "#ffb547" },
          { stat: String(n("research")), label: "research", color: "#b9a3ff" },
          { stat: String(n("hackathon") + n("personal")), label: "hackathon and personal", color: "#5fe3b0" },
        ],
      };
    }
    case "experience":
      return {
        ...base,
        kicker: "Experience",
        title: `${v.experience.length} internships`,
        subtitle: `Across AI, machine learning and data science: ${v.experience.map((e) => e.org).join(", ")}.`,
      };
    case "skills":
      return {
        ...base,
        kicker: "Skills",
        title: "Every skill, with proof",
        subtitle: "Grouped by area. Each one links to the project where he used it.",
        facts: v.toolsByCategory.slice(0, 3).map(([c, ts]) => ({ stat: String(ts.length), label: CATEGORY_NAMES[c], color: c === "agents" ? "#7fdcff" : c === "ml" ? "#b9a3ff" : "#5fe3b0" })),
      };
    case "research":
      return {
        ...base,
        kicker: "Research",
        title: "Papers, results, lessons",
        subtitle: v.projects.filter((p) => p.kind === "research").map((p) => p.title).join(" · "),
      };
    case "contact":
      return { ...base, kicker: "Contact", title: agent.name, subtitle: `${agent.role}. Email is the fastest way to reach him.` };
  }
}
