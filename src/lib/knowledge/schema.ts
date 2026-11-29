import { z } from "zod";

/** The four role dimensions the adaptation engine reasons over. */
export const ROLES = ["ml", "agents", "backend", "research"] as const;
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

/** "draft" = placeholder copy that must be replaced before launch. */
const ContentStatus = z.enum(["draft", "final"]);

export const Project = z.object({
  id: slug,
  title: z.string().min(1),
  oneLiner: z.string().min(1).max(140),
  status: ContentStatus,
  tags: RoleWeights,
  summary: z.object({
    recruiter: z.string().min(1),
    engineer: z.string().min(1),
  }),
  trace: z.object({
    goal: z.string().min(1),
    plan: z.array(z.string().min(1)).min(1),
    tools: z.array(slug).min(1),
    result: z.string().min(1),
  }),
  links: z
    .object({
      repo: z.url().optional(),
      demo: z.url().optional(),
      paper: z.url().optional(),
      video: z.url().optional(),
    })
    .default({}),
});
export type Project = z.infer<typeof Project>;

export const Tool = z.object({
  id: slug,
  name: z.string().min(1),
  category: z.enum(["language", "ml", "agents", "backend", "data", "infra", "hardware"]),
  roles: RoleWeights,
});
export type Tool = z.infer<typeof Tool>;

export const Evidence = z.object({
  project: slug,
  label: z.string().min(1),
  url: z.url().optional(),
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

export const Agent = z.object({
  name: z.string().min(1),
  handle: slug,
  version: z.string().regex(/^v\d+\.\d+$/),
  role: z.string().min(1),
  affiliation: z.string().min(1),
  availability: z.string().min(1),
  contact: z.object({
    email: z.email(),
    github: z.url(),
    linkedin: z.url().optional(),
    cal: z.url().optional(),
    resume: z.string().optional(),
  }),
});

export const Knowledge = z
  .object({
    agent: Agent,
    projects: z.array(Project).min(1),
    tools: z.array(Tool).min(1),
    evidence: z.record(slug, z.array(Evidence).min(1)),
    hero: z.object({ default: HeroVariant }).extend(
      Object.fromEntries(ROLES.map((r) => [r, HeroVariant])) as Record<Role, typeof HeroVariant>,
    ),
    companies: z.record(slug, Company),
  })
  .superRefine((k, ctx) => {
    const projectIds = new Set<string>();
    const toolIds = new Set<string>();

    k.projects.forEach((p, i) => {
      if (projectIds.has(p.id))
        ctx.addIssue({ code: "custom", path: ["projects", i, "id"], message: `duplicate project id "${p.id}"` });
      projectIds.add(p.id);
    });
    k.tools.forEach((t, i) => {
      if (toolIds.has(t.id))
        ctx.addIssue({ code: "custom", path: ["tools", i, "id"], message: `duplicate tool id "${t.id}"` });
      toolIds.add(t.id);
    });

    k.projects.forEach((p, i) =>
      p.trace.tools.forEach((t, j) => {
        if (!toolIds.has(t))
          ctx.addIssue({ code: "custom", path: ["projects", i, "trace", "tools", j], message: `unknown tool "${t}"` });
      }),
    );

    for (const [toolId, items] of Object.entries(k.evidence)) {
      if (!toolIds.has(toolId))
        ctx.addIssue({ code: "custom", path: ["evidence", toolId], message: `evidence for unknown tool "${toolId}"` });
      items.forEach((e, j) => {
        if (!projectIds.has(e.project))
          ctx.addIssue({ code: "custom", path: ["evidence", toolId, j, "project"], message: `unknown project "${e.project}"` });
      });
    }

    for (const [s, c] of Object.entries(k.companies)) {
      c.pin.forEach((pid, j) => {
        if (!projectIds.has(pid))
          ctx.addIssue({ code: "custom", path: ["companies", s, "pin", j], message: `pins unknown project "${pid}"` });
      });
    }
  });
export type Knowledge = z.infer<typeof Knowledge>;
