import { describe, expect, it } from "vitest";
import { buildView } from "@/lib/view";
import { buildKB } from "@/lib/vt3/kb";
import { ask } from "@/lib/vt3/ask";

const kb = buildKB(buildView());
const a = (q: string) => ask(q, kb);

describe("VT-3 answers from the knowledge base", () => {
  it("answers skills he has, with the project that proves it", () => {
    const r = a("Does he know LangGraph?")!;
    expect(r.kind).toBe("skill");
    expect(r.text).toMatch(/LangGraph\.js: yes/);
    expect(r.links[0].href).toBe("/projects#project-agent-builder-platform");
    expect(a("has he used rag?")!.text).toMatch(/RAG: yes/);
    expect(a("does he know langgraph?")!.text).toMatch(/\(A2A delegation/);
    expect(a("experience with scikit-learn?")!.text).toMatch(/scikit-learn: yes/i);
    expect(a("is he familiar with oauth")!.text).toMatch(/OAuth/);
  });

  it("never claims a skill that isn't on file", () => {
    for (const q of ["Does he know PyTorch?", "has he used kubernetes", "any experience with TensorFlow?"]) {
      const r = a(q)!;
      expect(r.kind).toBe("unknown");
      expect(r.text).toMatch(/won't claim it/);
    }
  });

  it("finds things mentioned in his work even when not a listed skill", () => {
    const r = a("has he worked with Azure?")!;
    expect(r.text).toMatch(/comes up in his TechnoCIT/);
  });

  it("answers recruiter screening facts", () => {
    expect(a("When does he graduate?")!.text).toMatch(/Aug 2028/);
    expect(a("Does he need a visa?")!.text).toMatch(/UAE/);
    expect(a("where is he based")!.text).toMatch(/Sharjah/);
    expect(a("Can he work in the UAE?")!.text).toMatch(/Open to roles in the UAE/);
    expect(a("is he in dubai?")!.text).toMatch(/Sharjah/);
    expect(a("is he available for an internship next summer?")!.text).toMatch(/Summer 2027/);
    expect(a("what's his GPA?")!.text).toMatch(/aren't on file/);
    expect(a("what hackathons has he won?")!.text).toMatch(/^5\+ hackathon wins\. On this site: 1st place/);
    expect(a("why should we hire him?")!.text).toMatch(/internships across AI/);
    expect(a("where has he worked?")!.text).toMatch(/TechnoCIT/);
  });

  it("answers about a project or internship by name", () => {
    expect(a("tell me about hermes")!.links[0].href).toBe("/projects#project-project-hermes");
    expect(a("what is the car price project?")!.links[0].href).toBe("/projects#project-car-price-pipeline");
    expect(a("what did he do at TechnoCIT?")!.text).toMatch(/Artificial Intelligence Intern at TechnoCIT/);
  });

  it("summarises a whole area", () => {
    const r = a("what ML experience does he have?")!;
    expect(r.text).toMatch(/^Machine learning:/);
    expect(r.links[0].href).toBe("/skills#cat-ml");
  });

  it("says so when something isn't on file", () => {
    expect(a("what is his favourite colour?")!.kind).toBe("unknown");
  });

  it("leaves commands to the command line", () => {
    for (const q of ["projects", "show skills", "research", "contact", "what have I seen?", "who are you?", "I'm a recruiter", "hi", "send cv", "forget me"])
      expect(a(q), q).toBeNull();
  });

  it("doesn't trip on look-alike words", () => {
    expect(a("what is the false positive rate?")?.text ?? "").not.toMatch(/discuss with him/);
    expect(a("is the agent builder based on langgraph?")!.text).not.toMatch(/Sharjah/);
    expect(a("does he know next.js?")!.text).not.toMatch(/TypeScript: yes/);
  });
});
