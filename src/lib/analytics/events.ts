import { z } from "zod";

/**
 * Anonymous, aggregate-only events. No cookies, no IDs, no IPs, no free text:
 * every field is an enum or a known slug, so nothing personal can slip in.
 */
const slug = z.string().regex(/^[a-z0-9]+(?:[-:][a-z0-9]+)*$/).max(60);
const Module = z.enum(["projects", "experience", "skills", "research", "contact"]);

export const Event = z.discriminatedUnion("t", [
  z.object({ t: z.literal("visit"), src: z.enum(["direct", "linkedin", "github", "google", "company", "other"]), dev: z.enum(["desktop", "touch"]) }),
  z.object({ t: z.literal("open"), m: Module }),
  z.object({ t: z.literal("dwell"), m: Module, ms: z.number().int().min(0).max(30 * 60 * 1000) }),
  z.object({ t: z.literal("persona"), p: z.enum(["recruiter", "engineer", "researcher", "curious"]) }),
  z.object({ t: z.literal("mission"), id: slug }),
  z.object({ t: z.literal("trace"), id: slug }),
  z.object({ t: z.literal("cv") }),
  z.object({ t: z.literal("email") }),
  z.object({ t: z.literal("company"), slug }),
  z.object({ t: z.literal("role"), r: z.enum(["ml", "agents", "backend", "research"]) }),
  z.object({ t: z.literal("cmd"), k: z.enum(["nav", "persona", "report", "cv", "forget", "company", "role", "who", "unknown"]) }),
]);
export type Event = z.infer<typeof Event>;

/** Which hash fields an event increments, and by how much. */
export function fieldsFor(e: Event): [string, number][] {
  switch (e.t) {
    case "visit":
      return [["visit", 1], [`src:${e.src}`, 1], [`dev:${e.dev}`, 1]];
    case "open":
      return [[`open:${e.m}`, 1]];
    case "dwell":
      return [[`dwell:${e.m}`, e.ms]];
    case "persona":
      return [[`persona:${e.p}`, 1]];
    case "mission":
      return [[`mission:${e.id}`, 1]];
    case "trace":
      return [[`trace:${e.id}`, 1]];
    case "cv":
      return [["cv", 1]];
    case "email":
      return [["email", 1]];
    case "company":
      return [[`company:${e.slug}`, 1]];
    case "role":
      return [[`role:${e.r}`, 1]];
    case "cmd":
      return [[`cmd:${e.k}`, 1]];
  }
}
