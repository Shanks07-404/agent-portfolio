import agent from "../../../knowledge/agent.json";
import projects from "../../../knowledge/projects.json";
import experience from "../../../knowledge/experience.json";
import tools from "../../../knowledge/tools.json";
import evidence from "../../../knowledge/evidence.json";
import evals from "../../../knowledge/evals.json";
import limitations from "../../../knowledge/limitations.json";
import versions from "../../../knowledge/versions.json";
import hero from "../../../knowledge/hero.json";
import companies from "../../../knowledge/companies.json";
import { formatErrors, parseKnowledge } from "./parse";

const result = parseKnowledge({
  agent, projects, experience, tools, evidence, evals, limitations, versions, hero, companies,
});

// Fail loudly at build/import time: a broken knowledge base must never ship.
if (!result.ok) throw new Error(formatErrors(result.errors));

// "demo-*" companies exist for the test suite. They stay off unless the build
// sets VT3_DEMO=1 (CI does; Vercel doesn't), so the live site never serves them.
if (process.env.VT3_DEMO === "1") {
  for (const [slug, c] of Object.entries(result.data.companies)) if (slug.startsWith("demo-")) c.active = true;
}

export const knowledge = result.data;
export * from "./schema";
