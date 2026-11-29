/**
 * VT-3's question answering. Every answer is built from Vrushank's own
 * knowledge base: if something isn't on file, VT-3 says so instead of
 * guessing. Deterministic, instant, runs in the browser, costs nothing.
 */

export type KBTool = { id: string; name: string; cat: string; catName: string; uses: { id: string; title: string; label?: string }[] };
export type KBProject = { id: string; title: string; kind: string; kindName: string; org?: string; period: string; summary: string; tools: string[]; result: string; award?: string; text: string };
export type KBRole = { role: string; org: string; period: string; lead: string; text: string; projects: string[] };
export type KB = {
  name: string;
  role: string;
  degree: string;
  school: string;
  graduation: string;
  location: string;
  workRights: string;
  availability: string;
  email: string;
  resume: string;
  tools: KBTool[];
  projects: KBProject[];
  experience: KBRole[];
  highlights: { stat: string; label: string; href: string }[];
  alsoOnCV: string[];
  results: { benchmark: string; score: string; context: string; project?: string }[];
  categories: Record<string, string>;
};

export type Link = { label: string; href: string };
export type Answer = { text: string; links: Link[]; kind: "fact" | "skill" | "project" | "list" | "unknown" };

/** Other names people use for tools he has. */
export const ALIASES: Record<string, string[]> = {
  "langgraph-js": ["langgraph"],
  "langchain-js": ["langchain"],
  a2a: ["a2a", "agent-to-agent", "agent to agent"],
  "agentic-memory": ["agent memory", "agentic memory", "memory tiers", "long-term memory"],
  rag: ["rag", "retrieval augmented", "retrieval-augmented"],
  "prompt-engineering": ["prompt engineering", "prompting", "prompts"],
  "vector-embeddings": ["embedding", "embeddings", "vector search", "vector database", "vectors"],
  "scikit-learn": ["sklearn", "scikit"],
  opencv: ["opencv", "computer vision", "image processing"],
  "signal-processing": ["signal processing", "dsp"],
  "power-bi": ["power bi", "powerbi"],
  "nodejs-express": ["node", "nodejs", "node.js", "express"],
  websockets: ["websocket", "web sockets"],
  sse: ["server-sent events", "sse", "streaming responses"],
  "oauth-oidc": ["oauth", "oidc", "openid", "sso", "single sign-on"],
  mongodb: ["mongo", "mongodb", "nosql"],
  react: ["react", "reactjs", "react.js"],
  d3: ["d3", "d3.js"],
  typescript: ["typescript", "javascript", "js", "ts"],
  git: ["git", "version control"],
};

/** Common skills people ask about. If none of his material mentions one, VT-3 says so plainly. */
export const COMMON = [
  "pytorch", "tensorflow", "keras", "jax", "hugging face", "huggingface", "transformers", "fine-tuning", "fine tuning", "lora",
  "java", "c++", "c#", "golang", "rust", "kotlin", "swift", "php", "ruby", "scala",
  "aws", "gcp", "google cloud", "azure", "docker", "kubernetes", "k8s", "terraform", "ci/cd", "linux",
  "sql", "postgres", "postgresql", "mysql", "redis", "spark", "hadoop", "kafka", "airflow", "snowflake", "dbt",
  "next.js", "nextjs", "vue", "angular", "django", "spring", "graphql",
  "nlp", "deep learning", "reinforcement learning", "mlops", "openai", "anthropic", "gemini", "groq", "mistral", "deepseek",
];

const CATEGORY_WORDS: [RegExp, string][] = [
  [/\b(machine learning|ml)\b/, "ml"],
  [/\b(agents?|agentic|llms?|multi-agent)\b/, "agents"],
  [/\b(backend|back-end|apis?|servers?|auth)\b/, "backend"],
  [/\b(frontend|front-end|ui)\b/, "frontend"],
  [/\b(data analysis|data science|analytics|data viz|visuali[sz]ation|data)\b/, "data"],
];

/** Things the command line handles itself; questions about these aren't for search. */
const RESERVED = /\b(what have i seen|what did i see|my session|coverage|forget|reset|who are you|what are you|what can you|help me|^help$)\b|^(hi|hello|hey)\b|\bi'?m an? |\bi am an? /;

const QUESTION = /\?|^(does|do|did|has|have|had|can|could|is|are|was|were|what|which|where|when|why|how|who|tell me|any|show me|list)\b|\b(know|knows|used|uses|use|experience with|experience in|worked (with|on)|familiar|good at|skilled|proficient)\b/;

export const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const word = (term: string) => new RegExp(`(^|[^a-z0-9+#.])${esc(term)}(?=$|[^a-z0-9+#])`);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const projectLink = (p: { id: string; title: string }): Link => ({ label: p.title, href: `/projects#project-${p.id}` });

export function toolsIn(t: string, kb: KB) {
  return kb.tools.filter((tool) => {
    const names = [tool.name.toLowerCase(), tool.id.replace(/-/g, " "), ...(ALIASES[tool.id] ?? [])];
    return names.some((n) => word(n).test(t));
  });
}

/** Other names for his projects, so "the car price one" or "Hermes" finds the right one. */
const PROJECT_ALIASES: Record<string, string[]> = {
  "agent-builder-platform": ["agent builder", "multi-agent builder"],
  "rag-ids-integrity": ["rag poisoning", "poisoning", "intrusion detection", "msn paper", "msn"],
  "adaptive-iot-agent": ["smart iot", "adaptive iot", "iot agent", "mape-k", "mapek"],
  gradscope: ["gradscope"],
  fourierlens: ["fourierlens", "fourier"],
  "car-price-pipeline": ["car price", "automotive", "price estimation", "price prediction"],
  "project-hermes": ["hermes", "lunar", "landing zone"],
  "enterprise-sso": ["sso portal", "enterprise sso", "login portal"],
  senselink: ["senselink", "parkinson", "parkinson's"],
  "team-noor": ["noor"],
};

function projectsIn(t: string, kb: KB) {
  return kb.projects.filter((p) => t.includes(p.title.toLowerCase()) || (PROJECT_ALIASES[p.id] ?? []).some((a) => word(a).test(t)));
}

function roleIn(t: string, kb: KB) {
  return kb.experience.find((r) => {
    const first = r.org.toLowerCase().split(/\s+/)[0];
    return first.length >= 4 && word(first).test(t);
  });
}

/** Nice display names for skills he doesn't list (so "next.js" reads "Next.js"). */
export const DISPLAY: Record<string, string> = {
  pytorch: "PyTorch", tensorflow: "TensorFlow", jax: "JAX", "hugging face": "Hugging Face", huggingface: "Hugging Face", lora: "LoRA",
  "c++": "C++", "c#": "C#", golang: "Go", php: "PHP", aws: "AWS", gcp: "GCP", "google cloud": "Google Cloud", k8s: "Kubernetes",
  "ci/cd": "CI/CD", sql: "SQL", postgres: "PostgreSQL", postgresql: "PostgreSQL", mysql: "MySQL", dbt: "dbt",
  "next.js": "Next.js", nextjs: "Next.js", graphql: "GraphQL", nlp: "NLP", mlops: "MLOps", openai: "OpenAI", deepseek: "DeepSeek",
};
export const display = (t: string) => DISPLAY[t] ?? t.replace(/\b\w/g, (c) => c.toUpperCase());

/** True when the term appears without "no", "not", "without" or "instead of" just before it. */
function affirmed(text: string, term: string) {
  const re = new RegExp(`(^|[^a-z0-9+#.])${esc(term)}(?=$|[^a-z0-9+#])`, "g");
  for (const m of text.matchAll(re)) {
    const before = text.slice(Math.max(0, m.index - 24), m.index);
    if (!/\b(no|not|without|instead of|rather than|never)\b[^.]*$/.test(before)) return true;
  }
  return false;
}

/** Search his own words (project summaries, results, internship bullets) for a term. */
export function mentions(term: string, kb: KB) {
  return {
    projects: kb.projects.filter((p) => affirmed(p.text, term)),
    roles: kb.experience.filter((r) => affirmed(r.text, term)),
  };
}

function skillAnswer(tools: KBTool[]): Answer {
  const links: Link[] = [];
  const parts = tools.slice(0, 3).map((tool) => {
    if (!tool.uses.length) {
      links.push({ label: tool.name, href: `/skills#tool-${tool.id}` });
      return `${tool.name} is on his CV, but no public project shows it yet`;
    }
    const where = tool.uses.slice(0, 2);
    where.forEach((u) => links.push(projectLink(u)));
    const extra = tool.uses.length > 2 ? ` and ${tool.uses.length - 2} more` : "";
    const l0 = where[0].label;
    // lower-case the first letter unless it starts an acronym ("A2A", "RAG")
    const detail = l0 ? ` (${/^[A-Z][a-z]/.test(l0) ? l0.charAt(0).toLowerCase() + l0.slice(1) : l0})` : "";
    return `${tool.name}: yes, in ${list(where.map((u) => u.title))}${extra}${detail}`;
  });
  const uniq = links.filter((l, i) => links.findIndex((x) => x.href === l.href) === i).slice(0, 3);
  return { kind: "skill", text: `${parts.join(". ")}.`, links: uniq };
}

function categoryAnswer(cat: string, kb: KB): Answer {
  const tools = kb.tools.filter((t) => t.cat === cat);
  const used = tools.filter((t) => t.uses.length);
  const projects = [...new Map(used.flatMap((t) => t.uses).map((u) => [u.id, u])).values()].slice(0, 3);
  return {
    kind: "list",
    text: `${kb.categories[cat]}: ${list(tools.slice(0, 6).map((t) => t.name))}${tools.length > 6 ? ` and ${tools.length - 6} more` : ""}. Best shown in ${list(projects.map((p) => p.title))}.`,
    links: [{ label: `All ${kb.categories[cat].toLowerCase()} skills`, href: `/skills#cat-${cat}` }, ...projects.slice(0, 2).map(projectLink)],
  };
}

export function ask(raw: string, kb: KB): Answer | null {
  const t = raw.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
  if (!t || RESERVED.test(t)) return null;
  const isQuestion = QUESTION.test(t);
  const email: Link = { label: `Email ${kb.name.split(" ")[0]}`, href: `mailto:${kb.email}` };

  // --- plain facts recruiters screen on ---
  if (/\b(graduat\w*|class of|final year|finish(es|ing)? (his )?(degree|studies)|year of study)\b/.test(t))
    return { kind: "fact", text: `He graduates in ${kb.graduation}: ${kb.degree}, ${kb.school}.`, links: [email] };
  if (/\b(visa|sponsor\w*|relocat\w*|work (rights|permit|authori[sz]ation)|right to work|where (is he|does he) (live|based|located)|(can|could) he work (in|from)|work in the|\buae\b|dubai|sharjah|abu dhabi|where is he from|location|located|based (in|out of)|where.* based|remote|on-?site|hybrid|country|countries)\b/.test(t))
    return { kind: "fact", text: `He's based in ${kb.location}. ${kb.workRights}.`, links: [email] };
  if (/\b(is he available|available (for|to)|when.* available|availability|start date|when can he start|notice period|open to work|is he looking)\b/.test(t))
    return { kind: "fact", text: `${kb.availability}. Graduating ${kb.graduation}.`, links: [email, { label: "CV", href: kb.resume }] };
  if (/\b(c?gpa|grades?|marks|percentage|transcript)\b/.test(t))
    return { kind: "unknown", text: "His grades aren't on file here, so I won't guess. Ask him directly.", links: [email] };
  if (/\b(salary|stipend|pay|compensation|expected ctc|ctc)\b/.test(t))
    return { kind: "fact", text: "That's one to discuss with him directly.", links: [email] };
  if (/\b(phone|whatsapp|email|contact|reach (him|out))\b/.test(t) && isQuestion)
    return { kind: "fact", text: `Email is fastest: ${kb.email}.`, links: [email] };
  if (/\b(university|college|school|degree|studying|study|education|bits)\b/.test(t) && isQuestion)
    return { kind: "fact", text: `${kb.degree} at ${kb.school}, graduating ${kb.graduation}.`, links: [email] };
  if (/\b(hackathons?|awards?|won|wins|prizes?|competitions?)\b/.test(t)) {
    const won = kb.projects.filter((p) => p.award);
    const total = kb.highlights.find((h) => /hackathon/i.test(h.label))?.stat;
    const lead = total ? `${total} hackathon wins. On this site` : `${won.length} hackathon wins`;
    return { kind: "list", text: `${lead}: ${list(won.map((p) => `${p.award} with ${p.title}`))}.`, links: won.slice(0, 3).map(projectLink) };
  }
  if (/\b(why (should (we|i) )?hire|best|strongest|proudest|top projects?|most impressive|highlights?|stand ?out)\b/.test(t)) {
    const label = (href: string) => kb.projects.find((p) => href.endsWith(`#project-${p.id}`))?.title ?? href.slice(1).replace(/^\w/, (c) => c.toUpperCase());
    return { kind: "list", text: `In short: ${kb.highlights.map((h) => `${h.stat} ${h.label}`).join("; ")}.`, links: kb.highlights.slice(0, 3).map((h) => ({ label: label(h.href), href: h.href })) };
  }
  if (/\b(internships?|where (has|did) he work(ed)?|companies|work experience|employers?|jobs?)\b/.test(t) && isQuestion)
    return {
      kind: "list",
      text: `${kb.experience.length} internships: ${list(kb.experience.map((r) => `${r.role} at ${r.org} (${r.period})`))}.`,
      links: [{ label: "Experience", href: "/experience" }],
    };

  // --- which models / LLM providers ---
  if (/\b(which|what) (llms?|models|providers|apis)\b|\bllm providers?\b|\bllms? (has|did) he\b/.test(t)) {
    const r = kb.results.find((x) => /llm providers/i.test(x.benchmark));
    if (r) {
      const p = kb.projects.find((x) => x.id === r.project);
      return { kind: "fact", text: `${r.score} providers behind one adapter: ${r.context}. Local models through Ollama in his research.`, links: p ? [projectLink(p)] : [] };
    }
  }

  // --- a measured result ---
  const plain = t.replace(/[-/]/g, " ");
  const STOP = new Set(["the", "his", "what", "was", "is", "of", "vs", "and", "for", "a", "in", "on", "how", "did", "he", "rate", "score"]);
  const hit = kb.results.find((x) => {
    const words = x.benchmark.toLowerCase().replace(/[-/().,]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
    return words.filter((w) => word(w).test(plain)).length >= 2;
  });
  if (hit) {
    const p = kb.projects.find((x) => x.id === hit.project);
    return { kind: "fact", text: `${hit.benchmark}: ${hit.score} (${hit.context}).`, links: p ? [projectLink(p)] : [] };
  }

  // --- one of his internships, by company ---
  const r = roleIn(t, kb);
  if (r) {
    const linked = kb.projects.filter((p) => r.projects.includes(p.id));
    return {
      kind: "project",
      text: `${r.role} at ${r.org} (${r.period}). ${r.lead.replace(/\.?$/, ".")}`,
      links: [{ label: "Experience", href: "/experience" }, ...linked.slice(0, 2).map(projectLink)],
    };
  }

  // --- a specific project ---
  const ps = projectsIn(t, kb);
  if (ps.length) {
    const p = ps[0];
    const tools = p.tools.map((id) => kb.tools.find((x) => x.id === id)?.name).filter(Boolean).slice(0, 4) as string[];
    return {
      kind: "project",
      text: `${p.title} (${p.kindName}${p.org ? `, ${p.org}` : ""}, ${p.period}): ${p.summary} Built with ${list(tools)}. ${p.result}`,
      links: [projectLink(p)],
    };
  }

  // --- skills and tools ---
  const tools = toolsIn(t, kb);
  if (tools.length) return skillAnswer(tools);

  // on his CV, though no project shows it yet
  const cv = kb.alsoOnCV.find((s) => word(s.toLowerCase().replace(/s$/, "")).test(t) || word(s.toLowerCase()).test(t));
  if (cv) return { kind: "skill", text: `${cv} is on his CV, though no public project shows it yet. Ask him for an example.`, links: [{ label: "CV", href: kb.resume }, email] };

  // a common skill that isn't one of his listed tools: check his own words before saying no
  const asked = COMMON.filter((c) => word(c).test(t));
  if (asked.length) {
    const term = asked[0];
    const m = mentions(term, kb);
    const label = display(term);
    if (m.projects.length || m.roles.length) {
      const where = [...m.roles.map((r) => `his ${r.org} internship`), ...m.projects.map((p) => p.title)].slice(0, 2);
      const links = [...(m.roles.length ? [{ label: "Experience", href: "/experience" }] : []), ...m.projects.slice(0, 2).map(projectLink), email];
      return { kind: "skill", text: `${label} comes up in ${list(where)}, but it isn't one of his listed skills. Ask him how deep it goes.`, links: links.slice(0, 3) };
    }
    const near = /(torch|tensor|keras|jax|hugging|transformer|fine|lora|nlp|deep|mlops)/.test(term)
      ? kb.tools.filter((x) => ["scikit-learn", "opencv"].includes(x.id))
      : /(sql|postgres|mysql|redis|spark|hadoop|kafka|airflow|snowflake|dbt)/.test(term)
        ? kb.tools.filter((x) => x.id === "mongodb" || x.id === "pandas")
        : [];
    return {
      kind: "unknown",
      text: `${label} isn't in his projects, internships or CV, so I won't claim it.${near.length ? ` Closest on file: ${list(near.map((x) => x.name))}.` : ""}`,
      links: [{ label: "All skills", href: "/skills" }, email],
    };
  }

  // --- a whole area ("what ML experience does he have?") ---
  if (isQuestion) {
    for (const [re, cat] of CATEGORY_WORDS) if (re.test(t)) return categoryAnswer(cat, kb);
  }

  if (/\bexperience\b/.test(t) && isQuestion)
    return {
      kind: "list",
      text: `${kb.experience.length} internships: ${list(kb.experience.map((r) => `${r.role} at ${r.org} (${r.period})`))}.`,
      links: [{ label: "Experience", href: "/experience" }],
    };

  if (isQuestion)
    return {
      kind: "unknown",
      text: "That isn't in what he's given me, and I'd rather say so than guess. Try a skill (\"does he know RAG?\"), a project, or his availability. Or ask him directly.",
      links: [email],
    };
  return null;
}
