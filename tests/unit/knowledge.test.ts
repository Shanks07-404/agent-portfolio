import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseKnowledge } from "@/lib/knowledge/parse";

const FILES = ["agent", "projects", "tools", "evidence", "hero", "companies"] as const;
const load = () =>
  Object.fromEntries(
    FILES.map((f) => [f, JSON.parse(readFileSync(join("knowledge", `${f}.json`), "utf8"))]),
  ) as Record<(typeof FILES)[number], any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("knowledge base", () => {
  it("real knowledge base is valid", () => {
    const r = parseKnowledge(load());
    expect(r.ok ? [] : r.errors).toEqual([]);
  });

  it("rejects a company slug that pins an unknown project", () => {
    const k = load();
    k.companies["bad-co"] = { ...k.companies["example-ml"], pin: ["does-not-exist"] };
    const r = parseKnowledge(k);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join()).toMatch(/pins unknown project "does-not-exist"/);
  });

  it("rejects a non-kebab-case company slug", () => {
    const k = load();
    k.companies["Bad_Slug"] = k.companies["example-ml"];
    expect(parseKnowledge(k).ok).toBe(false);
  });

  it("rejects an invalid role on a company", () => {
    const k = load();
    k.companies["example-ml"].role = "sales";
    expect(parseKnowledge(k).ok).toBe(false);
  });

  it("rejects a project trace referencing an unknown tool", () => {
    const k = load();
    k.projects[0].trace.tools.push("cobol");
    const r = parseKnowledge(k);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join()).toMatch(/unknown tool "cobol"/);
  });

  it("rejects duplicate project ids", () => {
    const k = load();
    k.projects.push(k.projects[0]);
    expect(parseKnowledge(k).ok).toBe(false);
  });

  it("rejects role weights outside 0..1", () => {
    const k = load();
    k.tools[0].roles.ml = 1.5;
    expect(parseKnowledge(k).ok).toBe(false);
  });

  it("requires a hero variant for every role", () => {
    const k = load();
    delete k.hero.research;
    expect(parseKnowledge(k).ok).toBe(false);
  });
});
