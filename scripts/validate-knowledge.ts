/**
 * Validates the knowledge base before every build.
 * Usage: tsx scripts/validate-knowledge.ts [dir]   (default: ./knowledge)
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { formatErrors, parseKnowledge } from "../src/lib/knowledge/parse";

const FILES = ["agent", "projects", "tools", "evidence", "hero", "companies"] as const;
const dir = resolve(process.argv[2] ?? "knowledge");

const raw: Record<string, unknown> = {};
for (const f of FILES) {
  const path = join(dir, `${f}.json`);
  try {
    raw[f] = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    console.error(`✗ Could not read ${path}: ${(e as Error).message}`);
    process.exit(1);
  }
}

const result = parseKnowledge(raw);
if (!result.ok) {
  console.error(formatErrors(result.errors));
  process.exit(1);
}

const drafts = result.data.projects.filter((p) => p.status === "draft").map((p) => p.id);
console.log(
  `✓ Knowledge valid: ${result.data.projects.length} projects, ${result.data.tools.length} tools, ` +
    `${Object.keys(result.data.companies).length} company slugs`,
);
if (drafts.length) console.warn(`⚠ Draft content still present: ${drafts.join(", ")}`);
