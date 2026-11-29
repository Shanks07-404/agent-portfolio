import { describe, expect, it } from "vitest";
import { companyMention, intent, roleMention } from "@/components/hud/modules";

describe("VT-3 intent matching", () => {
  it("finds company mentions", () => {
    expect(companyMention("I'm from Demo Co")).toBe("Demo Co");
    expect(companyMention("we're at Stripe")).toBe("Stripe");
    expect(companyMention("I work for OpenAI")).toBe("OpenAI");
    expect(companyMention("recruiting for Careem")).toBe("Careem");
    expect(companyMention("I'm from LinkedIn")).toBeNull();
    expect(companyMention("show projects")).toBeNull();
    expect(companyMention("I'm a recruiter at Careem")).toBe("Careem");
    expect(companyMention("hi, I'm from Noon")).toBe("Noon");
  });

  it("never mistakes a question about him for a company", () => {
    for (const q of ["has he worked with LangGraph", "what did he do at TechnoCIT?", "does he have experience with docker", "is he good with React"])
      expect(companyMention(q), q).toBeNull();
  });

  it("finds hiring roles", () => {
    expect(roleMention("hiring for backend")).toBe("backend");
    expect(roleMention("ML")).toBe("ml");
    expect(roleMention("agentic AI role")).toBe("agents");
    expect(roleMention("show projects")).toBeNull();
    expect(roleMention("tell me about his html skills")).toBeNull();
  });

  it("routes plain commands", () => {
    expect(intent("show projects").href).toBe("/projects");
    expect(intent("what have I seen?").action).toBe("report");
    expect(intent("I'm a recruiter").persona).toBe("recruiter");
    expect(intent("make me a sandwich").reply).toMatch(/don't have that on file/);
  });
});
