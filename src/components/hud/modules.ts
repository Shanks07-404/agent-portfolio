import type { Persona } from "@/lib/vt3/personas";

export const MODULES = [
  { id: "projects", href: "/projects", label: "Projects", code: "M-01", agent: "mission files" },
  { id: "experience", href: "/experience", label: "Experience", code: "M-02", agent: "service record" },
  { id: "skills", href: "/skills", label: "Skills", code: "M-03", agent: "tool registry" },
  { id: "research", href: "/research", label: "Research", code: "M-04", agent: "lab notes" },
  { id: "contact", href: "/contact", label: "Contact", code: "M-05", agent: "uplink" },
] as const;

export type ModuleId = (typeof MODULES)[number]["id"];

/** What VT-3 says when a module opens. */
export const OPEN_LINES: Record<ModuleId, (p: Persona | null) => string> = {
  projects: (p) =>
    p === "recruiter"
      ? "Mission files, sorted for a recruiter: industry work and wins first."
      : p === "engineer"
        ? "Mission files with execution traces open. Architecture, tools, results."
        : p === "researcher"
          ? "Mission files, research first."
          : "Mission files. Ten systems; the first three are the ones to read.",
  experience: () => "Service record. Three roles, most recent first.",
  skills: () => "Tool registry. Every tool links to the mission where it was used.",
  research: () => "Lab notes: the papers, the evals, and the incident reports. I keep the failures on file too.",
  contact: () => "Uplink open. Email is the fastest route to him.",
};

export type Intent = {
  href?: string;
  reply: string;
  persona?: Persona;
  action?: "cv" | "forget" | "report";
  /** a hiring focus the visitor stated, e.g. "hiring for ML" */
  role?: "ml" | "agents" | "backend" | "research";
};

export type CompanyRef = { slug: string; name: string };

/** "I'm from Acme", "we're at Acme", "I work for Acme" -> "Acme" */
export function companyMention(raw: string): string | null {
  const m = raw.match(/\b(?:i'?m|i am|we'?re|we are|recruiting|hiring)?\s*(?:from|at|with|for|work(?:ing)?\s+(?:at|for))\s+([A-Za-z0-9][A-Za-z0-9 .&'-]{1,40})$/i);
  if (!m) return null;
  const name = m[1].trim().replace(/[.!?]+$/, "");
  const generic = ["linkedin", "github", "google search", "a company", "work", "fun", "ml", "agents", "backend", "research", "ml roles"];
  return generic.includes(name.toLowerCase()) ? null : name;
}

const ROLE_WORDS: [Intent["role"], string[]][] = [
  ["ml", ["machine learning", "ml engineer", "ml role", "ml intern", "data scien", "ml"]],
  ["agents", ["agent", "agentic", "llm", "genai", "ai engineer"]],
  ["backend", ["backend", "back-end", "api", "platform engineer"]],
  ["research", ["research role", "research intern", "research assistant"]],
];

/** "hiring for backend", "ML", "agentic AI role" */
export function roleMention(raw: string): Intent["role"] | null {
  const t = raw.toLowerCase().trim();
  const hiring = /hiring|role|position|intern|looking for/.test(t);
  for (const [role, words] of ROLE_WORDS) {
    if (words.some((w) => (w === "ml" ? /\bml\b/.test(t) : t.includes(w))) && (hiring || t.split(/\s+/).length <= 3)) return role;
  }
  return null;
}

const has = (t: string, ...words: string[]) => words.some((w) => t.includes(w));

/** Small, honest intent matcher. No LLM: VT-3 only claims what it can do. */
export function intent(raw: string): Intent {
  const t = raw.toLowerCase().trim();
  if (!t) return { reply: "Say something and I'll act on it. Try: projects, skills, research, contact." };
  if (has(t, "recruit", "hiring", "talent")) return { persona: "recruiter", reply: "Recruiter. I'll keep things short and put industry work first." };
  if (has(t, "engineer", "developer", "dev ")) return { persona: "engineer", reply: "Engineer. Execution traces will open by default." };
  if (has(t, "research", "professor", "phd", "paper")) {
    if (has(t, "i'm", "i am", "im ")) return { persona: "researcher", reply: "Researcher. Papers and method first." };
    return { href: "/research", reply: "Opening the lab notes." };
  }
  if (has(t, "curious", "just looking", "browsing")) return { persona: "curious", reply: "Fair. I'll show you the interesting parts." };
  if (has(t, "project", "work", "mission", "built", "portfolio")) return { href: "/projects", reply: "Pulling the mission files." };
  if (has(t, "experience", "intern", "job", "career", "history")) return { href: "/experience", reply: "Opening the service record." };
  if (has(t, "skill", "tool", "stack", "tech", "language")) return { href: "/skills", reply: "Opening the tool registry." };
  if (has(t, "contact", "email", "hire", "reach", "linkedin")) return { href: "/contact", reply: "Opening the uplink." };
  if (has(t, "what have i seen", "what did i see", "my session", "report", "coverage", "how much", "what do you know"))
    return { action: "report", reply: "" };
  if (has(t, "cv", "resume", "résumé")) return { action: "cv", reply: "Sending his CV now." };
  if (has(t, "forget", "reset", "privacy", "delete")) return { action: "forget", reply: "Done. I've forgotten everything about you." };
  if (has(t, "home", "back", "close")) return { href: "/", reply: "Closing the panel." };
  if (has(t, "who are you", "what are you", "vt-3", "vt3")) return { reply: "I'm VT-3, Vrushank's personal agent. I learn who you are and show you the parts of his work that matter to you. Everything I learn stays in your browser." };
  if (has(t, "help", "what can")) return { reply: "I can open projects, experience, skills, research or contact, send his CV, or tune things if you tell me you're a recruiter, engineer or researcher." };
  if (has(t, "hello", "hi", "hey")) return { reply: "Hello. Tell me who you are, or ask for his projects." };
  return { reply: "I don't have that on file. Try: projects, skills, research, contact, or CV." };
}
