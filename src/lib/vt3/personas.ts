import type { Role } from "@/lib/knowledge";

/** Who VT-3 thinks it is talking to. */
export const PERSONAS = ["recruiter", "engineer", "researcher", "curious"] as const;
export type Persona = (typeof PERSONAS)[number];

export const PERSONA_COOKIE = "vt3_persona";

export function asPersona(v: unknown): Persona | null {
  return typeof v === "string" && (PERSONAS as readonly string[]).includes(v) ? (v as Persona) : null;
}

type PersonaConfig = {
  label: string;
  /** what the visitor taps */
  chip: string;
  /** VT-3's reply when chosen */
  ack: string;
  /** opening line of the briefing */
  briefIntro: string;
  /** project order; anything not listed follows in knowledge order */
  order: string[];
  /** redline notes VT-3 pins to specific projects for this visitor */
  notes: Record<string, string>;
  /** role weights this persona implies, seeds the interest profile */
  seed: Partial<Record<Role, number>>;
};

export const PERSONA_CONFIG: Record<Persona, PersonaConfig> = {
  recruiter: {
    label: "Recruiter",
    chip: "I'm a recruiter",
    ack: "Recruiter. Got it. I'll keep it short: three projects, the facts, and how to reach him.",
    briefIntro: "Short version first. Industry work and wins on top; everything is one click deeper if you need it.",
    order: ["agent-builder-platform", "project-hermes", "rag-ids-integrity", "car-price-pipeline", "team-noor"],
    notes: {
      "agent-builder-platform": "Shipped in industry. Start here.",
      "project-hermes": "1st place at Space Week x Supernova.",
      "rag-ids-integrity": "Full research pipeline; now moving onto a physical IoT testbed.",
    },
    seed: { agents: 0.4, ml: 0.4, backend: 0.3 },
  },
  engineer: {
    label: "Engineer",
    chip: "I'm an engineer",
    ack: "Engineer. I'll skip the adjectives and open how each project was built: architecture, tools, what broke.",
    briefIntro: "Traces are open by default. Repos are linked where the code is public.",
    order: ["agent-builder-platform", "gradscope", "rag-ids-integrity", "fourierlens", "enterprise-sso"],
    notes: {
      "agent-builder-platform": "A2A delegation, 7-provider adapter, SSE under a token budget.",
      gradscope: "Autograd from scratch. No PyTorch, no NumPy.",
      "rag-ids-integrity": "Verification with zero embedding or LLM calls per entry.",
    },
    seed: { agents: 0.5, backend: 0.5, ml: 0.4 },
  },
  researcher: {
    label: "Researcher",
    chip: "I'm a researcher",
    ack: "Researcher. Papers and method first, then the systems they turned into.",
    briefIntro: "Research up front: problem, method, result. The engineering follows.",
    order: ["rag-ids-integrity", "adaptive-iot-agent", "fourierlens", "gradscope"],
    notes: {
      "rag-ids-integrity": "Poisoning defense for RAG over structured telemetry.",
      "adaptive-iot-agent": "Memory-informed MAPE-K. Also how I work.",
      fourierlens: "Spectral bias, made visible.",
    },
    seed: { research: 0.8, ml: 0.5, agents: 0.4 },
  },
  curious: {
    label: "Just curious",
    chip: "Just curious",
    ack: "Fair. I'll show you the interesting parts and learn what you like as you go.",
    briefIntro: "A bit of everything. I'll reorder things as I learn what you're into.",
    order: ["agent-builder-platform", "gradscope", "project-hermes", "fourierlens"],
    notes: {
      gradscope: "Watch a neural net untangle data, live.",
      "project-hermes": "Picking safe landing spots on the Moon.",
    },
    seed: { agents: 0.3, ml: 0.3, research: 0.3, backend: 0.2 },
  },
};

export const VT3_LINES = {
  greet: "I'm VT-3. I represent Vrushank Tipnis, an ML and agentic AI engineer. Who's asking?",
  greetBack: (p: Persona) =>
    `Welcome back. Last time you were here as a ${PERSONA_CONFIG[p].label.toLowerCase()}. Pick up where you left off, or tell me if that changed.`,
  skip: "No answer is an answer. I'll work it out from what you look at.",
  forgot: "Done. I've forgotten everything about you. Fresh start.",
};
