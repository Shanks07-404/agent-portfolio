/**
 * Job-description fit check. Reads a pasted job description, finds the skills
 * and screening facts it asks for, and scores each against Vrushank's own
 * evidence. Runs in the browser; the text never leaves the page.
 *
 * Rule-based for now. The scoring function is the seam where a learned
 * ranker can replace the hand-set credits below.
 */
import { COMMON, display, mentions, toolsIn, word, type KB, type KBTool } from "./ask";

export type Evidence = "proven" | "in-work" | "related" | "on-cv" | "gap";
export type Requirement = {
  /** what the job asked for, in display form */
  skill: string;
  evidence: Evidence;
  /** "must" lines count double "nice to have" lines */
  weight: 1 | 0.5;
  /** where his evidence is */
  proof: { label: string; href: string }[];
  note?: string;
  /** a capability ("Dashboards and reporting") rather than a named tool */
  capability?: boolean;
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
export const CREDIT: Record<Evidence, number> = { proven: 1, "in-work": 0.8, related: 0.4, "on-cv": 0.5, gap: 0 };

const NICE = /\b(nice to have|nice-to-have|preferred|bonus|a plus|plus:|good to have|desirable|optional)\b/i;
/** Lines about the company or the perks, not about the candidate. */
const NOT_ASKED = /\b(is an? (company|startup|global|leading|fast-growing)|we are (a|an)\b|founded in|award(ed)? for|you('ll| will) gain|we offer|benefits|perks|exposure to|great place to|our mission|about us|clear path to)\b/i;
const MUST_HEAD = /\b(requirements?|required|must|minimum|qualifications|what you('ll)? (need|bring)|you have|skills)\b/i;

/** Split into lines, carrying "nice to have" sections forward until the next heading. */
/** Headings that LinkedIn copies sometimes glue onto the previous line. */
const INLINE_HEAD = /\s+(?=(?:nice to have|nice-to-have|preferred qualifications|bonus points|requirements|what you('ll)? need|responsibilities|qualifications)\b\s*:?)/gi;

function lines(jd: string) {
  const out: { text: string; nice: boolean }[] = [];
  let section: "must" | "nice" = "must";
  for (const raw of jd.replace(INLINE_HEAD, "\n").split(/\r?\n|(?<=[.;])\s+(?=[A-Z•\-*])/)) {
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
  const months = t.match(/\b(\d{1,2})[- ]months?\b/);
  const fullTime = /\bfull[- ]time\b/.test(t);
  if (/\b(intern(ship)?s?)\b/.test(t)) out.push({ label: "Internship", ok: true, note: kb.availability + "." });
  if (fullTime || (months && Number(months[1]) >= 4)) {
    const what = [months ? `${months[1]}-month` : "", fullTime ? "full-time" : "", /\bon-?site\b/.test(t) ? "on-site" : ""].filter(Boolean).join(", ");
    out.push({
      label: what.charAt(0).toUpperCase() + what.slice(1),
      ok: null,
      note: `He's a full-time student until ${kb.graduation} (${kb.availability.charAt(0).toLowerCase()}${kb.availability.slice(1)}). Ask him whether this length and schedule fit his studies.`,
    });
  }
  if (/\b(recent|fresh|new) (stem |cs |computer science |engineering )?(graduates?|grads?)\b|\bgraduated (in|from)\b|\bfreshers?\b/.test(t))
    out.push({ label: "Recent graduate", ok: false, note: `He's a current student, graduating ${kb.graduation}, not a recent graduate.` });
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

/**
 * What a job actually asks for is often a capability ("build dashboards",
 * "validate data quality"), not a tool name. Each capability lists the
 * projects and internships that show it. Evidence is named, never inferred.
 */
export type Capability = { name: string; jd: RegExp; projects?: string[]; roles?: string[]; related?: string };
export const CAPABILITIES: Capability[] = [
  { name: "AI agents and LLM tools", jd: /\b(ai agents?|agentic|llms?|ai tools?|ai-powered|genai|generative ai|ai-native|ai-first|multi-agent)\b/, projects: ["agent-builder-platform", "adaptive-iot-agent"], roles: ["TechnoCIT"] },
  { name: "Automated workflows", jd: /\b(automat\w+|workflows?|orchestrat\w+)\b/, projects: ["agent-builder-platform"], roles: ["TechnoCIT"] },
  { name: "Dashboards and reporting", jd: /\b(dashboards?|reports?|reporting|business intelligence|visuali[sz]\w+|visual summar\w*)\b/, projects: ["car-price-pipeline", "senselink"], roles: ["Krutanic"] },
  { name: "Data analysis and insight", jd: /\b(data analysis|analy[sz]e|analytics|insights?|trends|kpis?|business metrics|eda)\b/, projects: ["car-price-pipeline"], roles: ["Krutanic"] },
  { name: "Data cleaning and pipelines", jd: /\b(data cleaning|cleaning|data collection|etl|data pipelines?|pre-?process\w*|wrangling|normali[sz]\w*)\b/, projects: ["car-price-pipeline"], roles: ["Smartlife", "Krutanic"] },
  { name: "Data quality and validation", jd: /\b(data quality|validat\w+|accuracy|inconsistenc\w+|data integrity|cross-?check\w*|anomal\w+)\b/, projects: ["rag-ids-integrity", "senselink"] },
  { name: "Machine learning models", jd: /\b(machine learning|ml models?|predictive model\w*|regression|classification|model training)\b/, projects: ["car-price-pipeline", "rag-ids-integrity", "gradscope"], roles: ["Krutanic"] },
  {
    name: "Telecom or network data",
    jd: /\b(telecom\w*|e-?sim|network data|connectivity|mobile network\w*|isp)\b/,
    projects: ["rag-ids-integrity"],
    related: "Network-traffic datasets in his research; no telecom industry experience",
  },
];

function capability(c: Capability, kb: KB): Requirement {
  const ps = (c.projects ?? []).map((id) => kb.projects.find((p) => p.id === id)).filter((p) => !!p);
  const rs = (c.roles ?? []).map((org) => kb.experience.find((r) => r.org.startsWith(org))).filter((r) => !!r);
  const proof = [...rs.slice(0, 1).map((r) => ({ label: `${r.org.split(" ")[0]} internship`, href: "/experience" })), ...ps.slice(0, 2).map((p) => ({ label: p.title, href: `/projects#project-${p.id}` }))];
  if (c.related && ps.length) return { skill: c.name, weight: 1, evidence: "related", proof, note: c.related, capability: true };
  if (ps.length) return { skill: c.name, weight: 1, evidence: "proven", proof, capability: true };
  if (rs.length) return { skill: c.name, weight: 1, evidence: "in-work", proof, capability: true };
  return { skill: c.name, weight: 1, evidence: "gap", proof: [], capability: true };
}

/** Every requirement the rules find in one job-description line, keyed for de-duplication. */
export function lineHits(text: string, weight: 1 | 0.5, kb: KB): [string, Requirement][] {
  const out: [string, Requirement][] = [];
  const t = text.toLowerCase().replace(/[’]/g, "'");
  for (const tool of toolsIn(t, kb)) out.push([`tool:${tool.id}`, { skill: tool.name, weight, ...toolEvidence(tool) }]);
  for (const c of CAPABILITIES) if (c.jd.test(t)) out.push([`cap:${c.name}`, { ...capability(c, kb), weight }]);
  for (const s of cvHits(t, kb)) out.push([`cv:${s}`, { skill: s, weight, evidence: "on-cv", proof: [{ label: "CV", href: kb.resume }] }]);
  for (const c of COMMON) {
    if (!word(c).test(t)) continue;
    // skip if a listed tool already covers this phrase (e.g. "computer vision" -> OpenCV)
    if (toolsIn(c, kb).length) continue;
    const m = mentions(c, kb);
    const where = [...m.roles.map(() => ({ label: "Experience", href: "/experience" })), ...m.projects.map((p) => ({ label: p.title, href: `/projects#project-${p.id}` }))].slice(0, 2);
    out.push([`common:${display(c)}`, where.length ? { skill: display(c), weight, evidence: "in-work", proof: where, note: "Comes up in his work, not a listed skill" } : { skill: display(c), weight, evidence: "gap", proof: [] }]);
  }
  return out;
}

/** Screening facts on a line: experience years, degree, graduation, location, visa, contract length. */
const SCREENING = /\b(\d+\s*\+?\s*(?:-|to)?\s*\d*\s*years?|bachelor'?s?|master'?s|phd|degree|graduat\w*|freshers?|visa|sponsorship|work authori[sz]ation|right to work|\d{1,2}[- ]months?|full[- ]time|part[- ]time|on-?site|hybrid|remote|relocat\w+|based in|location)\b/i;
const HEADING = /^[^.!?]{0,40}:$|^(about (the|this) (role|job|team|company|us)|responsibilities|requirements|qualifications|nice to have|nice-to-have|preferred qualifications|what you('ll)? (do|need|bring)|bonus points|benefits|perks|who you are)\s*:?$/i;

export type LineLabel = "must" | "nice" | "screening" | "not_asked";

/**
 * What the rules make of each line, as one of the four line labels the ML
 * line classifier learns. A line the rules take nothing from counts as
 * not_asked, since it adds nothing to the score. Used to pre-label training
 * data and as the rules baseline; checkFit() itself doesn't call this.
 */
export function ruleLines(jdRaw: string, kb: KB): { text: string; label: LineLabel; hits: string[] }[] {
  return lines(jdRaw.slice(0, 12000)).map(({ text, nice }) => {
    if (HEADING.test(text) || NOT_ASKED.test(text)) return { text, label: "not_asked", hits: [] };
    const hits = lineHits(text, nice ? 0.5 : 1, kb).map(([k]) => k);
    if (hits.length) return { text, label: nice ? "nice" : "must", hits };
    return { text, label: SCREENING.test(text) ? "screening" : "not_asked", hits };
  });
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
    if (NOT_ASKED.test(text)) continue;
    for (const [key, r] of lineHits(text, nice ? 0.5 : 1, kb)) add(key, r);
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
  const bandWords = { strong: "Strong skills match", good: "Good skills match", partial: "Partial skills match", weak: "Weak skills match", unclear: "Not enough to go on" }[band];
  const checks = facts(jd, kb).filter((f) => f.ok !== true).map((f) => f.label.toLowerCase());
  const summary =
    band === "unclear"
      ? "VT-3 couldn't find enough skills it recognises in this job description to judge the fit. Read his projects directly, or ask him."
      : `${bandWords} (${score}/100). ${proven} of ${requirements.length} things it asks for are proven in his projects${bestProjects[0] ? `; start with ${bestProjects[0].title}` : ""}.${gaps.length ? ` Not on file: ${gaps.slice(0, 4).join(", ")}.` : ""}${checks.length ? ` Check before shortlisting: ${checks.join("; ")}.` : ""}`;

  return { requirements, facts: facts(jd, kb), score, band, proven, total: requirements.length, bestProjects, summary };
}
