import { describe, expect, it } from "vitest";
import { buildView } from "@/lib/view";
import { buildKB } from "@/lib/vt3/kb";
import { checkFit, ruleLines } from "@/lib/vt3/fit";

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

  it("reads capabilities, not just tool names, and flags schedule mismatches (real LinkedIn JD)", () => {
    const jd = `BNESIM is a company operating in the Telecom for Travel sector. We are looking for an AI Data Analytics Intern to join our Data & Analytics team in Dubai.
You will use AI tools and agents every day to analyze data, build reports and dashboards, and develop workflows. This is an ideal fit for a recent STEM graduate.
This is a 6-month, full-time, on-site contract with a clear path to convert. You will gain hands-on exposure to real telecom data.
Design and run AI-powered workflows and agents that automate data collection, cleaning, and reporting tasks
Validate data quality and accuracy by cross-checking AI-generated outputs against source data and flagging inconsistencies
Nice to have
* Python for data analysis
* SQL
* Power BI or Tableau
* Knowledge of the telecom or eSIM industry`;
    const b = checkFit(jd, kb);
    const req = (n: string) => b.requirements.find((x) => x.skill === n);
    expect(req("AI agents and LLM tools")?.evidence).toBe("proven");
    expect(req("Dashboards and reporting")?.evidence).toBe("proven");
    expect(req("Data quality and validation")?.proof[0].href).toBe("/projects#project-rag-ids-integrity");
    expect(req("Data cleaning and pipelines")?.weight).toBe(1);
    expect(req("Telecom or network data")).toMatchObject({ evidence: "related", weight: 0.5 });
    expect(req("SQL")?.evidence).toBe("gap");
    expect(b.facts.find((f) => f.label === "Recent graduate")?.ok).toBe(false);
    expect(b.facts.find((f) => /6-month, full-time, on-site/i.test(f.label))?.ok).toBeNull();
    expect(b.summary).toMatch(/Check before shortlisting: .*6-month.*recent graduate/);
  });

  it("keeps must and nice apart even when line breaks were lost in the paste", () => {
    const flat = ML_INTERN.replace(/\s*\n\s*/g, " ");
    const r2 = checkFit(flat, kb);
    expect(r2.requirements.find((x) => x.skill === "Python")?.weight).toBe(1);
    expect(r2.requirements.find((x) => x.skill === "Docker")?.weight).toBe(0.5);
    expect(r2.score).toBe(r.score);
  });

  it("is honest about senior roles and unrelated text", () => {
    const senior = checkFit("Senior ML Engineer, London. 5+ years of experience. PhD preferred. Kubernetes, Spark, Scala, PyTorch.", kb);
    expect(senior.facts.find((f) => /years/.test(f.label))?.ok).toBe(false);
    expect(senior.facts.find((f) => /Location/.test(f.label))?.ok).toBe(false);
    expect(["weak", "partial"]).toContain(senior.band);
    expect(checkFit("We sell shoes. Friendly team.", kb).band).toBe("unclear");
  });

  it("labels each line the way the rules read it (pre-labels for the ML line classifier)", () => {
    const ls = ruleLines(ML_INTERN, kb);
    const label = (re: RegExp) => ls.find((l) => re.test(l.text))?.label;
    expect(label(/^About the role$/)).toBe("not_asked");
    expect(label(/^Requirements$/)).toBe("not_asked");
    expect(label(/Bachelor's degree/)).toBe("screening");
    expect(label(/^Strong Python and pandas$/)).toBe("must");
    expect(label(/^Docker$/)).toBe("nice");
    expect(ls.find((l) => /LangGraph/.test(l.text))?.hits).toEqual(expect.arrayContaining(["tool:langgraph-js", "tool:rag"]));
    // every requirement checkFit counts sits on a line ruleLines calls must or nice
    const asked = new Set(ls.filter((l) => l.label === "must" || l.label === "nice").flatMap((l) => l.hits));
    expect(asked.size).toBe(r.requirements.length);
  });
});
