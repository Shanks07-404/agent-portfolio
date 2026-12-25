import "server-only";
import { buildView, KIND_NAMES } from "@/lib/view";
import { buildKB } from "@/lib/vt3/kb";
import { ask } from "@/lib/vt3/ask";

/**
 * What other AI agents can ask VT-3 (over MCP and A2A). Same knowledge base and
 * the same rule as the site: answer from what's on file, never guess.
 */
const view = buildView();
const kb = buildKB(view);

export const AGENT_VERSION = "1.0.0";

const abs = (origin: string, href: string) => (href.startsWith("/") ? `${origin}${href}` : href);

export function answer(question: string, origin: string) {
  const q = question.trim().slice(0, 500);
  const a = ask(q, kb) ?? ask(`${q}?`, kb);
  if (!a) return { text: "Ask a question about Vrushank: his skills, projects, internships, research, graduation or availability.", links: [], known: false, kind: "unknown" as const };
  return { text: a.text, links: a.links.map((l) => ({ label: l.label, url: abs(origin, l.href) })), known: a.kind !== "unknown", kind: a.kind };
}

/** How many records an answer is drawn from (projects, internships, skills), for the monitor's "searched N records" line. */
export const RECORD_COUNT = view.projects.length + view.experience.length + view.tools.length;

export function profile(origin: string) {
  const { agent } = view;
  return {
    name: agent.name,
    role: agent.role,
    summary: agent.systemPrompt.join(" "),
    education: { degree: agent.education.degree, school: agent.education.school, graduation: agent.education.graduation },
    location: agent.location,
    workRights: agent.workRights,
    availability: agent.availability,
    highlights: kb.highlights.map((h) => ({ stat: h.stat, label: h.label, url: abs(origin, h.href) })),
    contact: { email: agent.contact.email, github: agent.contact.github, linkedin: agent.contact.linkedin, cv: abs(origin, agent.contact.resume) },
    site: origin,
  };
}

export const PROJECT_KINDS = ["work", "research", "personal", "hackathon"] as const;

export function projects(origin: string, kind?: string) {
  return view.projects
    .filter((p) => !kind || p.kind === kind)
    .map((p) => ({
      id: p.id,
      title: p.title,
      type: KIND_NAMES[p.kind],
      ...(p.org ? { org: p.org } : {}),
      period: p.period,
      ...(p.award ? { award: p.award } : {}),
      summary: p.summary.recruiter,
      url: `${origin}/projects#project-${p.id}`,
    }));
}

export function project(id: string, origin: string) {
  const p = view.projectById.get(id);
  if (!p) return null;
  return {
    id: p.id,
    title: p.title,
    type: KIND_NAMES[p.kind],
    ...(p.org ? { org: p.org } : {}),
    period: p.period,
    ...(p.award ? { award: p.award } : {}),
    summary: p.summary.recruiter,
    technical: p.summary.engineer,
    goal: p.trace.goal,
    steps: p.trace.plan,
    tools: p.trace.tools.map((t) => view.toolById.get(t)?.name ?? t),
    result: p.trace.result,
    links: Object.fromEntries(Object.entries(p.links).filter(([, v]) => v)),
    url: `${origin}/projects#project-${p.id}`,
  };
}

export const projectIds = () => view.projects.map((p) => p.id);

/** The origin to put in absolute links: the request's own, so previews link to themselves. */
export function originOf(req: Request) {
  return new URL(req.url).origin;
}

export const PUBLIC_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, accept, mcp-protocol-version, mcp-session-id, a2a-version",
  "Access-Control-Max-Age": "86400",
};
