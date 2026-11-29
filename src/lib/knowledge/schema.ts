import { z } from "zod";

/** Only web links: no javascript:, data: or other schemes can reach an href. */
const webUrl = () => z.url({ protocol: /^https?$/ });

/** The four role dimensions the adaptation engine reasons over. */
import { ROLES } from "./roles";
export { ROLES };
export const Role = z.enum(ROLES);
export type Role = z.infer<typeof Role>;

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be kebab-case (a-z, 0-9, -)");

const weight = z.number().min(0).max(1);

/** Relevance of an item to each role, 0..1. Missing role = 0. */
export const RoleWeights = z
  .partialRecord(Role, weight)
  .refine((w) => Object.keys(w).length > 0, "needs at least one role weight");
export type RoleWeights = z.infer<typeof RoleWeights>;

/** "draft" = copy that must be confirmed by the author before launch. */
const ContentStatus = z.enum(["draft", "final"]);

export const Project = z.object({
  id: slug,
  title: z.string().min(1),
  kind: z.enum(["research", "work", "personal", "hackathon"]),
  org: z.string().optional(),
  period: z.string().min(1),
  award: z.string().optional(),
  oneLiner: z.string().min(1).max(160),
  status: ContentStatus,
  tags: RoleWeights,
  summary: z.object({
    recruiter: z.string().min(1),
    engineer: z.string().min(1),
  }),
  trace: z.object({
    goal: z.string().min(1),
    plan: z.array(z.string().min(1)).min(1).max(6),
    tools: z.array(slug).min(1),
    result: z.string().min(1),
  }),
  links: z
    .object({
      repo: webUrl().optional(),
      demo: webUrl().optional(),
      paper: webUrl().optional(),
      video: webUrl().optional(),
    })
    .default({}),
});
export type Project = z.infer<typeof Project>;

export const TOOL_CATEGORIES = ["agents", "ml", "data", "backend", "frontend", "language", "infra"] as const;
export const Tool = z.object({
  id: slug,
  name: z.string().min(1),
  category: z.enum(TOOL_CATEGORIES),
  roles: RoleWeights,
});
export type Tool = z.infer<typeof Tool>;

export const Evidence = z.object({
  project: slug,
  label: z.string().min(1),
});

export const HeroVariant = z.object({
  subtitle: z.string().min(1).max(90),
  boot: z.string().min(1).max(60),
});

export const Company = z.object({
  company: z.string().min(1),
  role: Role,
  roleTitle: z.string().min(1),
  why: z.string().min(1).max(280),
  pin: z.array(slug).min(1).max(3),
  jdKeywords: z.array(z.string().min(1)).default([]),
  active: z.boolean().default(true),
});
export type Company = z.infer<typeof Company>;

export const Experience = z.object({
  id: slug,
  org: z.string().min(1),
  role: z.string().min(1),
  period: z.string().min(1),
  mode: z.string().optional(),
  bullets: z.array(z.string().min(1)).min(1),
  projects: z.array(slug).default([]),
});
export type Experience = z.infer<typeof Experience>;

export const Eval = z.object({
  benchmark: z.string().min(1),
  score: z.string().min(1),
  context: z.string().min(1),
  project: slug.optional(),
  status: ContentStatus.default("final"),
});

export const Limitation = z.object({
  title: z.string().min(1),
  symptom: z.string().min(1),
  fix: z.string().min(1),
  project: slug.optional(),
  status: ContentStatus,
});

export const Version = z.object({
  version: z.string().regex(/^v\d+$/),
  name: z.string().min(1),
  period: z.string().min(1),
  summary: z.string().min(1),
});

export const Agent = z.object({
  name: z.string().min(1),
  handle: slug,
  version: z.string().regex(/^v\d+\.\d+$/),
  role: z.string().min(1),
  systemPrompt: z.array(z.string().min(1)).min(1).max(4),
  location: z.string().min(1),
  availability: z.string().min(1),
  education: z.object({ school: z.string(), degree: z.string(), period: z.string(), graduation: z.string().min(1) }),
  /** where he can work, in plain words */
  workRights: z.string().min(1),
  /** the 2–4 facts a recruiter should leave with; each must link to a mission that backs it */
  /** skills on his CV that no project shows yet: VT-3 can say "on his CV" instead of "not on file" */
  alsoOnCV: z.array(z.string().min(1)).max(40).default([]),
  /** each backed by a section of the site, or by one project */
  highlights: z
    .array(
      z.object({
        stat: z.string().min(1).max(6),
        label: z.string().min(1).max(110),
        /** two to four words for tight spaces (link previews) */
        short: z.string().min(1).max(40),
        section: z.enum(["projects", "experience", "research"]),
        project: slug.optional(),
      }),
    )
    .min(2)
    .max(4),
  contact: z.object({
    email: z.email(),
    github: webUrl(),
    linkedin: webUrl().optional(),
    cal: webUrl().optional(),
    resume: z.string().startsWith("/"),
  }),
});

export const Knowledge = z
  .object({
    agent: Agent,
    projects: z.array(Project).min(1),
    experience: z.array(Experience).min(1),
    tools: z.array(Tool).min(1),
    evidence: z.record(slug, z.array(Evidence).min(1)),
    evals: z.array(Eval).min(1),
    limitations: z.array(Limitation),
    versions: z.array(Version).min(1),
    hero: z.object({ default: HeroVariant }).extend(
      Object.fromEntries(ROLES.map((r) => [r, HeroVariant])) as Record<Role, typeof HeroVariant>,
    ),
    companies: z.record(slug, Company),
  })
  .superRefine((k, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });

    const projectIds = new Set<string>();
    const toolIds = new Set<string>();
    k.projects.forEach((p, i) => {
      if (projectIds.has(p.id)) issue(["projects", i, "id"], `duplicate project id "${p.id}"`);
      projectIds.add(p.id);
    });
    k.tools.forEach((t, i) => {
      if (toolIds.has(t.id)) issue(["tools", i, "id"], `duplicate tool id "${t.id}"`);
      toolIds.add(t.id);
    });
    const checkProject = (pid: string | undefined, path: (string | number)[]) => {
      if (pid && !projectIds.has(pid)) issue(path, `unknown project "${pid}"`);
    };

    k.projects.forEach((p, i) =>
      p.trace.tools.forEach((t, j) => {
        if (!toolIds.has(t)) issue(["projects", i, "trace", "tools", j], `unknown tool "${t}"`);
      }),
    );
    for (const [toolId, items] of Object.entries(k.evidence)) {
      if (!toolIds.has(toolId)) issue(["evidence", toolId], `evidence for unknown tool "${toolId}"`);
      items.forEach((e, j) => checkProject(e.project, ["evidence", toolId, j, "project"]));
    }
    k.experience.forEach((e, i) => e.projects.forEach((p, j) => checkProject(p, ["experience", i, "projects", j])));
    k.evals.forEach((e, i) => checkProject(e.project, ["evals", i, "project"]));
    k.limitations.forEach((l, i) => checkProject(l.project, ["limitations", i, "project"]));
    k.agent.highlights.forEach((h, i) => h.project && checkProject(h.project, ["agent", "highlights", i, "project"]));
    for (const [s, c] of Object.entries(k.companies)) {
      c.pin.forEach((pid, j) => {
        if (!projectIds.has(pid)) issue(["companies", s, "pin", j], `pins unknown project "${pid}"`);
      });
    }
  });
export type Knowledge = z.infer<typeof Knowledge>;
