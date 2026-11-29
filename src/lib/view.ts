import { knowledge, type Knowledge, type Project, type Tool } from "@/lib/knowledge";

/**
 * Draft content (claims the author hasn't confirmed) is shown in dev and
 * preview deploys, never in production.
 */
export const SHOW_DRAFTS =
  process.env.NEXT_PUBLIC_SHOW_DRAFTS === "1" ||
  (process.env.VERCEL_ENV ? process.env.VERCEL_ENV !== "production" : process.env.NODE_ENV !== "production");

const keep = <T extends { status?: "draft" | "final" }>(x: T) => SHOW_DRAFTS || x.status !== "draft";

export type View = Knowledge & {
  projectById: Map<string, Project>;
  /** tool id -> projects whose trace used it (with optional evidence label) */
  usage: Map<string, { project: Project; label?: string }[]>;
  toolsByCategory: [Tool["category"], Tool[]][];
  toolById: Map<string, Tool>;
};

export function buildView(k: Knowledge = knowledge): View {
  const projects = k.projects.filter(keep);
  const projectById = new Map(projects.map((p) => [p.id, p]));

  const usage = new Map<string, { project: Project; label?: string }[]>();
  for (const p of projects) {
    for (const t of p.trace.tools) {
      const label = k.evidence[t]?.find((e) => e.project === p.id)?.label;
      usage.set(t, [...(usage.get(t) ?? []), { project: p, label }]);
    }
  }

  const order: Tool["category"][] = ["agents", "ml", "data", "backend", "frontend", "language", "infra"];
  const toolsByCategory = order
    .map((c) => [c, k.tools.filter((t) => t.category === c)] as [Tool["category"], Tool[]])
    .filter(([, ts]) => ts.length > 0);

  return {
    ...k,
    projects,
    evals: k.evals.filter(keep).filter((e) => !e.project || projectById.has(e.project)),
    limitations: k.limitations.filter(keep),
    experience: k.experience.map((e) => ({ ...e, projects: e.projects.filter((p) => projectById.has(p)) })),
    projectById,
    usage,
    toolsByCategory,
    toolById: new Map(k.tools.map((t) => [t.id, t])),
  };
}

export const CATEGORY_NAMES: Record<Tool["category"], string> = {
  agents: "Agents and LLMs",
  ml: "Machine learning",
  data: "Data",
  backend: "Backend and auth",
  frontend: "Frontend",
  language: "Languages",
  infra: "Tooling",
};

export const KIND_NAMES: Record<Project["kind"], string> = {
  research: "Research",
  work: "Industry",
  personal: "Personal",
  hackathon: "Hackathon",
};

/** Where a highlight points, and the colour of what backs it. */
export function highlightTarget(h: View["agent"]["highlights"][number], view: View) {
  const p = h.project ? view.projectById.get(h.project) : undefined;
  if (p) return { href: `/projects#project-${p.id}`, c: p.kind };
  return { href: `/${h.section}`, c: h.section === "experience" ? "work" : h.section === "research" ? "research" : "agents" };
}

