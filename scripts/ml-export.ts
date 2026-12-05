/**
 * Bridge between the site's rule engine and the Python training code in ml/.
 *
 *   tsx scripts/ml-export.ts evidence            > ml/data/evidence.json
 *   tsx scripts/ml-export.ts prelabel < jds.jsonl > prelabels.jsonl
 *
 * `evidence` lists everything the matcher may point at, built from knowledge/
 * through the same view the site uses, so the model can never cite something
 * that isn't on file. `prelabel` reads {"jd_id","text"} lines and writes one
 * row per JD line with the rules' label and requirement hits (each hit mapped
 * to evidence ids), used to pre-fill the labelling page and as the baseline.
 */
import { readFileSync } from "node:fs";
import { buildView } from "../src/lib/view";
import { buildKB } from "../src/lib/vt3/kb";
import { ALIASES, COMMON, display, mentions, word } from "../src/lib/vt3/ask";
import { CAPABILITIES, lineHits, ruleLines, type Evidence } from "../src/lib/vt3/fit";

const view = buildView();
const kb = buildKB(view);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

type EvidenceItem = { id: string; type: "project" | "role" | "tool" | "cv"; title: string; level: Evidence; text: string; href: string; period?: string };

function evidence(): EvidenceItem[] {
  const out: EvidenceItem[] = [];
  for (const p of view.projects) {
    const tools = p.trace.tools.map((t) => kb.tools.find((x) => x.id === t)?.name ?? t);
    out.push({
      id: `project:${p.id}`,
      type: "project",
      title: p.title,
      level: "proven",
      period: p.period,
      href: `/projects#project-${p.id}`,
      text: [p.title, p.oneLiner, p.summary.recruiter, p.summary.engineer, p.trace.goal, ...p.trace.plan, p.trace.result, `Tools: ${tools.join(", ")}`].join(" "),
    });
  }
  for (const e of view.experience) {
    out.push({ id: `role:${e.id}`, type: "role", title: `${e.role}, ${e.org}`, level: "in-work", period: e.period, href: "/experience", text: [e.role, e.org, ...e.bullets].join(" ") });
  }
  for (const t of kb.tools) {
    const names = [t.name, ...(ALIASES[t.id] ?? [])];
    out.push({
      id: `tool:${t.id}`,
      type: "tool",
      title: t.name,
      level: t.uses.length ? "proven" : "on-cv",
      href: `/skills#tool-${t.id}`,
      text: [`${[...new Set(names)].join(", ")} (${t.catName})`, ...t.uses.map((u) => `${u.title}${u.label ? `: ${u.label}` : ""}`)].join(". "),
    });
  }
  for (const s of kb.alsoOnCV) out.push({ id: `cv:${slug(s)}`, type: "cv", title: s, level: "on-cv", href: kb.resume, text: s });
  return out;
}

const roleId = (org: string) => view.experience.find((e) => e.org.startsWith(org))?.id;

/** Evidence ids behind one rule hit, best first. */
function idsFor(key: string): string[] {
  const [kind, rest] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
  if (kind === "tool") {
    const t = kb.tools.find((x) => x.id === rest);
    return [`tool:${rest}`, ...(t?.uses ?? []).map((u) => `project:${u.id}`)];
  }
  if (kind === "cap") {
    const c = CAPABILITIES.find((x) => x.name === rest);
    if (!c) return [];
    return [...(c.roles ?? []).map(roleId).filter(Boolean).map((r) => `role:${r}`), ...(c.projects ?? []).map((p) => `project:${p}`)];
  }
  if (kind === "cv") return [`cv:${slug(rest)}`];
  if (kind === "common") {
    const term = COMMON.find((c) => display(c) === rest) ?? rest.toLowerCase();
    const m = mentions(term, kb);
    return [...m.roles.map((r) => `role:${roleId(r.org)}`), ...m.projects.map((p) => `project:${p.id}`)];
  }
  return [];
}

/** The words in the line that triggered a hit, in the job's own wording ("dashboards", "LangGraph"). */
function fragment(key: string, text: string): string {
  const t = text.toLowerCase().replace(/[’]/g, "'");
  const rest = key.slice(key.indexOf(":") + 1);
  const at = (re: RegExp) => {
    const m = re.exec(t);
    if (!m) return null;
    const start = m.index + (m[1]?.length ?? 0);
    return text.slice(start, m.index + m[0].length);
  };
  let names: string[] = [];
  if (key.startsWith("tool:")) {
    const tool = kb.tools.find((x) => x.id === rest);
    if (tool) names = [tool.name.toLowerCase(), tool.id.replace(/-/g, " "), ...(ALIASES[tool.id] ?? [])];
  } else if (key.startsWith("cap:")) {
    const c = CAPABILITIES.find((x) => x.name === rest);
    const m = c && c.jd.exec(t);
    if (m) return text.slice(m.index, m.index + m[0].length);
  } else if (key.startsWith("cv:")) names = [rest.toLowerCase(), rest.toLowerCase().replace(/s$/, "")];
  else names = COMMON.filter((c) => display(c) === rest);
  for (const n of names) {
    const f = at(word(n));
    if (f) return f;
  }
  return rest;
}

function prelabel(input: string) {
  const rows: string[] = [];
  for (const raw of input.split("\n")) {
    if (!raw.trim()) continue;
    const { jd_id, text } = JSON.parse(raw) as { jd_id: string; text: string };
    ruleLines(text, kb).forEach((l, line_no) => {
      const hits = l.hits.length
        ? lineHits(l.text, l.label === "nice" ? 0.5 : 1, kb).map(([key, r]) => ({ key, skill: r.skill, span: fragment(key, l.text), level: r.evidence, ids: idsFor(key) }))
        : [];
      rows.push(JSON.stringify({ jd_id, line_no, text: l.text, pre_label: l.label, hits }));
    });
  }
  return rows.join("\n") + (rows.length ? "\n" : "");
}

const cmd = process.argv[2];
if (cmd === "evidence") process.stdout.write(JSON.stringify(evidence(), null, 1) + "\n");
else if (cmd === "prelabel") process.stdout.write(prelabel(readFileSync(0, "utf8")));
else {
  console.error("usage: tsx scripts/ml-export.ts evidence | prelabel < jds.jsonl");
  process.exit(2);
}
