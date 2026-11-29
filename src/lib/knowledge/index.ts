import agent from "../../../knowledge/agent.json";
import projects from "../../../knowledge/projects.json";
import tools from "../../../knowledge/tools.json";
import evidence from "../../../knowledge/evidence.json";
import hero from "../../../knowledge/hero.json";
import companies from "../../../knowledge/companies.json";
import { formatErrors, parseKnowledge } from "./parse";

const result = parseKnowledge({ agent, projects, tools, evidence, hero, companies });

// Fail loudly at build/import time: a broken knowledge base must never ship.
if (!result.ok) throw new Error(formatErrors(result.errors));

export const knowledge = result.data;
export * from "./schema";
