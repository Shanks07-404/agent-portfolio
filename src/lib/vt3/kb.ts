import { CATEGORY_NAMES, highlightTarget, KIND_NAMES, type View } from "@/lib/view";
import type { KB } from "./ask";

/** The slice of the knowledge base VT-3 answers from, small enough to ship to the browser. */
export function buildKB(view: View): KB {
  const { agent } = view;
  return {
    name: agent.name,
    role: agent.role,
    degree: agent.education.degree,
    school: agent.education.school,
    graduation: agent.education.graduation,
    location: agent.location,
    workRights: agent.workRights,
    availability: agent.availability,
    email: agent.contact.email,
    resume: agent.contact.resume,
    categories: CATEGORY_NAMES,
    tools: view.tools.map((t) => ({
      id: t.id,
      name: t.name,
      cat: t.category,
      catName: CATEGORY_NAMES[t.category],
      uses: (view.usage.get(t.id) ?? []).map(({ project, label }) => ({ id: project.id, title: project.title, ...(label ? { label } : {}) })),
    })),
    projects: view.projects.map((p) => ({
      id: p.id,
      title: p.title,
      kind: p.kind,
      kindName: KIND_NAMES[p.kind],
      ...(p.org ? { org: p.org } : {}),
      period: p.period,
      summary: p.summary.recruiter,
      tools: p.trace.tools,
      result: p.trace.result,
      ...(p.award ? { award: p.award } : {}),
      text: [p.title, p.oneLiner, p.summary.recruiter, p.summary.engineer, p.trace.goal, ...p.trace.plan, p.trace.result].join(" ").toLowerCase(),
    })),
    experience: view.experience.map((e) => ({
      role: e.role,
      org: e.org,
      period: e.period,
      lead: e.bullets[0] ?? "",
      text: e.bullets.join(" ").toLowerCase(),
      projects: e.projects,
    })),
    alsoOnCV: agent.alsoOnCV,
    results: view.evals.map((e) => ({ benchmark: e.benchmark, score: e.score, context: e.context, ...(e.project ? { project: e.project } : {}) })),
    highlights: agent.highlights
      .filter((h) => !h.project || view.projectById.has(h.project))
      .map((h) => ({ stat: h.stat, label: h.label, href: highlightTarget(h, view).href })),
  };
}
