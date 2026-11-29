/**
 * Job-description fit check. Reads a pasted job description, finds the skills
 * and screening facts it asks for, and scores each against Vrushank's own
 * evidence. Runs in the browser; the text never leaves the page.
 *
 * Rule-based for now. The scoring function is the seam where a learned
 * ranker can replace the hand-set credits below.
 */
import { COMMON, display, mentions, toolsIn, word, type KB, type KBTool } from "./ask";

export type Evidence = "proven" | "in-work" | "on-cv" | "gap";
export type Requirement = {
  /** what the job asked for, in display form */
  skill: string;
  evidence: Evidence;
  /** "must" lines count double "nice to have" lines */
  weight: 1 | 0.5;
  /** where his evidence is */
  proof: { label: string; href: string }[];
  note?: string;
};
export type Fact = { label: string; ok: boolean | null; note: string };
export type FitReport = {
  requirements: Requirement[];
  facts: Fact[];
  /** 0–100, weighted by must/nice and by strength of evidence */
  score: number;
  band: "strong" | "good" | "partial" | "weak" | "unclear";
  proven: number;
  total: number;
  bestProjects: { id: string; title: string; href: string; hits: string[] }[];
  summary: string;
};

/** Credit per kind of evidence. Proof in a project beats a line on a CV. */
export const CREDIT: Record<Evidence, number> = { proven: 1, "in-work": 0.7, "on-cv": 0.5, gap: 0 };

const NICE = /\b(nice to have|nice-to-have|preferred|bonus|a plus|plus:|good to have|desirable|optional)\b/i;
const MUST_HEAD = /\b(requirements?|required|must|minimum|qualifications|what you('ll)? (need|bring)|you have|skills)\b/i;

/** Split into lines, carrying "nice to have" sections forward until the next heading. */
function lines(jd: string) {
  const out: { text: string; nice: boolean }[] = [];
  let section: "must" | "nice" = "must";
  for (const raw of jd.split(/\r?\n|(?<=[.;])\s+(?=[A-Z•\-*])/)) {
    const text = raw.replace(/^[\s•\-*·–—>]+/, "").trim();
    if (!text) continue;
    const short = text.length < 60;
    if (short && NICE.test(text)) section = "nice";
    else if (short && MUST_HEAD.test(text)) section = "must";
    out.push({ text, nice: section === "nice" || NICE.test(text) });
  }
  return out;
}

function toolEvidence(tool: KBTool): Pick<Requirement, "evidence" | "proof"> {
  if (tool.uses.length) return { evidence: "proven", proof: tool.uses.slice(0, 3).map((u) => ({ label: u.title, href: `/projects#project-${u.id}` })) };
  return { evidence: "on-cv", proof: [{ label: "Skills", href: `/skills#tool-${tool.id}` }] };
}

/** Recognised phrases from his CV that no project shows yet ("Feature engineering"). */
function cvHits(t: string, kb: KB) {
  return kb.alsoOnCV.filter((s) => {
    const k = s.toLowerCase();
    return word(k).test(t) || word(k.replace(/s$/, "")).test(t);
  });
}

function facts(jd: string, kb: KB): Fact[] {
  const t = jd.toLowerCase();
  const out: Fact[] = [];
  const years = t.match(/(\d+)\s*\+?\s*(?:-|to)?\s*\d*\s*years?(?: of)?(?: professional| industry| relevant| work)? experience/);
  if (years) {
    const n = Number(years[1]);
    out.push({
      label: `${years[0].replace(/\s+/g, " ")}`,
      ok: n <= 1 ? true : false,
      note: n <= 1 ? "He has three internships." : `He's a student (graduating ${kb.graduation}) with three internships, so this is a stretch for a full-time role. Fine for an internship.`,
    });
  }
  if (/\b(intern(ship)?s?)\b/.test(t)) out.push({ label: "Internship", ok: true, note: kb.availability + "." });
  if (/\b(bachelor'?s?|b\.?\s?e\.?|b\.?\s?tech|b\.?\s?sc|undergraduate|degree|computer science|cs student)\b/.test(t))
    out.push({ label: "Degree", ok: true, note: `${kb.degree}, ${kb.school}; graduating ${kb.graduation}.` });
  const grad = t.match(/graduat\w*\s+(?:in|by|between)?\s*(?:\w+\s+)?(20\d\d)/);
  if (grad) {
    const y = Number(grad[1]);
    const his = Number(kb.graduation.match(/20\d\d/)?.[0]);
    out.push({ label: `Graduating ${y}`, ok: his ? his <= y + 1 && his >= y - 1 : null, note: `He graduates ${kb.graduation}.` });
  }
  if (/\b(phd|ph\.d|master'?s|m\.?s\.? in|msc|m\.tech)\b/.test(t)) out.push({ label: "Graduate degree", ok: false, note: "He's an undergraduate." });
  const place = t.match(/\b(dubai|abu dhabi|sharjah|uae|united arab emirates|remote|hybrid|on-?site|london|new york|san francisco|bangalore|bengaluru|singapore|riyadh|doha)\b/);
  if (place) {
    const local = /dubai|abu dhabi|sharjah|uae|united arab emirates|remote|hybrid|on-?site/.test(place[1]);
    out.push({ label: `Location: ${display(place[1])}`, ok: local, note: `Based in ${kb.location}. ${kb.workRights}.` });
  }
  if (/\b(visa sponsorship|sponsorship|work authori[sz]ation|right to work)\b/.test(t)) out.push({ label: "Work rights", ok: null, note: `${kb.workRights}. Ask him about anything outside the UAE.` });
  return out;
}

export function checkFit(jdRaw: string, kb: KB): FitReport {
  const jd = jdRaw.slice(0, 12000);
  const reqs = new Map<string, Requirement>();
  const add = (key: string, r: Requirement) => {
    const cur = reqs.get(key);
    // a skill named on a "must" line stays a must even if it also appears under nice-to-have
    if (!cur) reqs.set(key, r);
    else if (r.weight > cur.weight) reqs.set(key, { ...cur, weight: r.weight });
  };

  for (const { text, nice } of lines(jd)) {
    const t = text.toLowerCase().replace(/[’]/g, "'");
    const weight: 1 | 0.5 = nice ? 0.5 : 1;
    for (const tool of toolsIn(t, kb)) add(`tool:${tool.id}`, { skill: tool.name, weight, ...toolEvidence(tool) });
    for (const s of cvHits(t, kb)) add(`cv:${s}`, { skill: s, weight, evidence: "on-cv", proof: [{ label: "CV", href: kb.resume }] });
    for (const c of COMMON) {
      if (!word(c).test(t)) continue;
      // skip if a listed tool already covers this phrase (e.g. "computer vision" -> OpenCV)
      if (toolsIn(c, kb).length) continue;
      const m = mentions(c, kb);
      const where = [...m.roles.map(() => ({ label: "Experience", href: "/experience" })), ...m.projects.map((p) => ({ label: p.title, href: `/projects#project-${p.id}` }))].slice(0, 2);
      add(`common:${display(c)}`, where.length ? { skill: display(c), weight, evidence: "in-work", proof: where, note: "Comes up in his work, not a listed skill" } : { skill: display(c), weight, evidence: "gap", proof: [] });
    }
  }

  const requirements = [...reqs.values()].sort((a, b) => b.weight - a.weight || CREDIT[b.evidence] - CREDIT[a.evidence] || a.skill.localeCompare(b.skill));
  const totalW = requirements.reduce((s, r) => s + r.weight, 0);
  const gotW = requirements.reduce((s, r) => s + r.weight * CREDIT[r.evidence], 0);
  const score = totalW ? Math.round((gotW / totalW) * 100) : 0;
  const band: FitReport["band"] = requirements.length < 2 ? "unclear" : score >= 75 ? "strong" : score >= 55 ? "good" : score >= 35 ? "partial" : "weak";
  const proven = requirements.filter((r) => r.evidence === "proven").length;

  // Projects that prove the most of what's asked, must-haves counting double.
  const hits = new Map<string, { title: string; score: number; hits: string[] }>();
  for (const r of requirements) {
    if (r.evidence !== "proven") continue;
    for (const p of r.proof) {
      const id = p.href.split("#project-")[1];
      if (!id) continue;
      const h = hits.get(id) ?? { title: p.label, score: 0, hits: [] };
      h.score += r.weight;
      h.hits.push(r.skill);
      hits.set(id, h);
    }
  }
  const bestProjects = [...hits.entries()]
    .sort((a, b) => b[1].score - a[1].score)
    .slice(0, 3)
    .map(([id, h]) => ({ id, title: h.title, href: `/projects#project-${id}`, hits: h.hits }));

  const gaps = requirements.filter((r) => r.evidence === "gap").map((r) => r.skill);
  const bandWords = { strong: "Strong fit", good: "Good fit", partial: "Partial fit", weak: "Weak fit", unclear: "Not enough to go on" }[band];
  const summary =
    band === "unclear"
      ? "VT-3 couldn't find enough skills it recognises in this job description to judge the fit. Read his projects directly, or ask him."
      : `${bandWords} (${score}/100). ${proven} of ${requirements.length} requested skills are proven in his projects${bestProjects[0] ? `; start with ${bestProjects[0].title}` : ""}.${gaps.length ? ` Not on file: ${gaps.slice(0, 4).join(", ")}.` : ""}`;

  return { requirements, facts: facts(jd, kb), score, band, proven, total: requirements.length, bestProjects, summary };
}
