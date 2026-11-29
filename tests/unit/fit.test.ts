import { describe, expect, it } from "vitest";
import { buildView } from "@/lib/view";
import { buildKB } from "@/lib/vt3/kb";
import { checkFit } from "@/lib/vt3/fit";

const kb = buildKB(buildView());

const ML_INTERN = `Machine Learning Intern – Dubai, UAE (Summer 2027)

About the role
You'll build LLM-powered agents and retrieval systems for our support team.

Requirements
- Currently pursuing a Bachelor's degree in Computer Science, graduating 2028
- Strong Python and pandas
- Experience with LangChain or LangGraph and RAG
- Familiar with scikit-learn and feature engineering
- PyTorch

Nice to have
- Docker
- FastAPI
- Experience with OpenAI APIs`;

describe("job-description fit", () => {
  const r = checkFit(ML_INTERN, kb);
  const get = (s: string) => r.requirements.find((x) => x.skill.toLowerCase() === s.toLowerCase());

  it("finds requested skills and grades them against his evidence", () => {
    expect(get("Python")?.evidence).toBe("proven");
    expect(get("LangGraph.js")?.evidence).toBe("proven");
    expect(get("RAG")?.evidence).toBe("proven");
    expect(get("Feature engineering")?.evidence).toBe("on-cv");
    expect(get("PyTorch")?.evidence).toBe("gap");
    expect(get("OpenAI")?.evidence).toBe("in-work");
  });

  it("weights must-haves above nice-to-haves", () => {
    expect(get("Python")?.weight).toBe(1);
    expect(get("Docker")?.weight).toBe(0.5);
    expect(get("FastAPI")?.weight).toBe(0.5);
  });

  it("links proof and names the best projects to read", () => {
    expect(get("RAG")!.proof[0].href).toMatch(/^\/projects#project-/);
    expect(r.bestProjects.length).toBeGreaterThan(0);
    expect(r.bestProjects[0].hits.length).toBeGreaterThan(1);
  });

  it("checks screening facts honestly", () => {
    const f = (l: RegExp) => r.facts.find((x) => l.test(x.label));
    expect(f(/Degree/)?.ok).toBe(true);
    expect(f(/Graduating 2028/)?.ok).toBe(true);
    expect(f(/Location/)?.ok).toBe(true);
    expect(f(/Internship/)?.ok).toBe(true);
  });

  it("gives a band and a plain summary that names gaps", () => {
    expect(["strong", "good"]).toContain(r.band);
    expect(r.summary).toMatch(/Not on file: .*PyTorch/);
  });

  it("is honest about senior roles and unrelated text", () => {
    const senior = checkFit("Senior ML Engineer, London. 5+ years of experience. PhD preferred. Kubernetes, Spark, Scala, PyTorch.", kb);
    expect(senior.facts.find((f) => /years/.test(f.label))?.ok).toBe(false);
    expect(senior.facts.find((f) => /Location/.test(f.label))?.ok).toBe(false);
    expect(["weak", "partial"]).toContain(senior.band);
    expect(checkFit("We sell shoes. Friendly team.", kb).band).toBe("unclear");
  });
});
