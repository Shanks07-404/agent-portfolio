"""Builds ml/data/fixtures/: a tiny hand-labelled set so the pipeline runs end to end
before real job descriptions exist. NOT a benchmark: 7 of the 9 JDs are written by
hand (synthetic: true) and the other 2 are the JDs already in tests/unit/fit.test.ts.

    python ml/tests/make_fixtures.py

Each JD is a list of (label, line) pairs written one requirement per line, so the
site's own line splitter must reproduce them exactly (checked below). Requirement
rows are (line index, span, evidence ids, level).
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fitdata import FIXTURE_DIR, LABELS, LEVELS, REPO, load_evidence  # noqa: E402

M, N, S, X = "must", "nice", "screening", "not_asked"
CAR, RAG, IOT, AGB, SSO, GRAD, HERMES, SENSE = (f"project:{p}" for p in ("car-price-pipeline", "rag-ids-integrity", "adaptive-iot-agent", "agent-builder-platform", "enterprise-sso", "gradscope", "project-hermes", "senselink"))
PY = ["tool:python", CAR, RAG]

JDS = [
    {
        "jd_id": "fx-nimbus-ai-eng-intern", "title": "AI Engineering Intern", "company": "Nimbus Labs", "region": "uae", "family": "ai", "seniority": "intern", "split": "train",
        "lines": [
            (X, "AI Engineering Intern – Abu Dhabi"),
            (X, "Nimbus Labs is a fast-growing startup building copilots for logistics teams."),
            (X, "What you'll do"),
            (M, "Build retrieval pipelines over our document store using vector databases"),
            (M, "Prototype LLM orchestration flows that route tasks between specialised agents"),
            (M, "Write evaluation harnesses to measure answer quality"),
            (X, "What we're looking for"),
            (M, "Solid Python skills"),
            (M, "Hands-on experience with an LLM framework such as LangChain or LlamaIndex"),
            (S, "Currently enrolled in a bachelor's program in computer science or a related field"),
            (S, "Available for a 3-month summer internship, on-site in Abu Dhabi"),
            (X, "Nice to have"),
            (N, "Experience deploying models with Docker"),
            (N, "Exposure to prompt design and guardrails"),
            (X, "We offer a monthly stipend, mentorship and a modern office."),
            (X, "Nimbus Labs is an equal opportunity employer."),
        ],
        "reqs": [
            (3, "retrieval pipelines", ["tool:rag", RAG], "proven"),
            (3, "vector databases", ["tool:vector-embeddings", RAG, IOT], "proven"),
            (4, "LLM orchestration flows", ["tool:langgraph-js", AGB, "role:technocit", "cv:multi-agent-orchestration"], "proven"),
            (4, "route tasks between specialised agents", ["tool:a2a", AGB], "proven"),
            (5, "evaluation harnesses to measure answer quality", [RAG], "related"),
            (7, "Python", PY, "proven"),
            (8, "LLM framework such as LangChain or LlamaIndex", ["tool:langchain-js", "tool:langgraph-js", AGB], "proven"),
            (12, "Docker", [], "gap"),
            (13, "prompt design and guardrails", ["tool:prompt-engineering", AGB], "proven"),
        ],
    },
    {
        "jd_id": "fx-gulf-retail-data-analyst", "title": "Data Analyst Intern", "company": "Gulf Retail Group", "region": "uae", "family": "data", "seniority": "intern", "split": "train",
        "lines": [
            (X, "Data Analyst Intern"),
            (X, "About us"),
            (X, "Gulf Retail Group operates 40 stores across the UAE and Oman."),
            (X, "Responsibilities"),
            (M, "Clean and transform sales data from multiple sources"),
            (M, "Build weekly KPI dashboards for store managers"),
            (M, "Write SQL queries to pull data from our warehouse"),
            (M, "Present findings to non-technical stakeholders"),
            (X, "Requirements"),
            (M, "Advanced Excel"),
            (M, "Power BI or Tableau"),
            (S, "Final-year student or fresh graduate in a quantitative field"),
            (S, "Must be based in Dubai or Sharjah"),
            (X, "Preferred"),
            (N, "Python (pandas) for analysis"),
            (N, "Basic statistics and A/B testing"),
        ],
        "reqs": [
            (4, "Clean and transform sales data", ["role:smartlife", "role:krutanic", CAR], "proven"),
            (5, "KPI dashboards", ["role:krutanic", CAR], "proven"),
            (6, "SQL", [], "gap"),
            (7, "Present findings to non-technical stakeholders", [], "gap"),
            (9, "Advanced Excel", [], "gap"),
            (10, "Power BI or Tableau", ["tool:power-bi", "tool:tableau"], "on-cv"),
            (14, "pandas", ["tool:pandas", CAR, RAG], "proven"),
            (15, "A/B testing", [], "gap"),
        ],
    },
    {
        "jd_id": "fx-orbit-backend-intern", "title": "Backend Engineering Intern", "company": "Orbit Systems", "region": "global", "family": "backend", "seniority": "intern", "split": "train",
        "lines": [
            (X, "Backend Engineering Intern"),
            (X, "Orbit Systems is a leading provider of fleet telematics."),
            (X, "The role"),
            (M, "Design and build REST APIs in Node.js"),
            (M, "Implement authentication with OAuth 2.0 and single sign-on"),
            (M, "Work with MongoDB and Redis"),
            (M, "Stream real-time vehicle updates to the dashboard over WebSockets"),
            (X, "You have"),
            (M, "Strong JavaScript or TypeScript"),
            (M, "Understanding of Git workflows"),
            (S, "1+ years of internship or project experience"),
            (S, "Graduating in 2027 or 2028"),
            (X, "Bonus points"),
            (N, "Kubernetes or any container orchestration"),
            (N, "Experience with message queues like Kafka"),
            (X, "Apply with your CV and GitHub profile."),
        ],
        "reqs": [
            (3, "REST APIs", ["cv:restful-apis", "tool:nodejs-express", AGB], "proven"),
            (3, "Node.js", ["tool:nodejs-express", AGB], "proven"),
            (4, "OAuth 2.0 and single sign-on", ["tool:oauth-oidc", SSO], "proven"),
            (5, "MongoDB", ["tool:mongodb"], "on-cv"),
            (5, "Redis", [], "gap"),
            (6, "WebSockets", ["tool:websockets", GRAD], "proven"),
            (8, "JavaScript or TypeScript", ["tool:typescript", AGB], "proven"),
            (9, "Git", ["tool:git"], "on-cv"),
            (13, "Kubernetes", [], "gap"),
            (14, "Kafka", [], "gap"),
        ],
    },
    {
        "jd_id": "fx-desert-vision-cv-intern", "title": "Computer Vision Research Intern", "company": "Desert Vision", "region": "gcc", "family": "ml", "seniority": "intern", "split": "val",
        "lines": [
            (X, "Computer Vision Research Intern"),
            (X, "Desert Vision builds perception systems for agriculture drones."),
            (M, "Train and evaluate deep learning models for crop detection"),
            (M, "Proficiency in PyTorch or TensorFlow"),
            (M, "Experience with OpenCV and image preprocessing"),
            (M, "Comfortable reading research papers and reproducing results"),
            (S, "Pursuing a BSc or MSc in computer science, EE or robotics"),
            (S, "6 months, full-time, Riyadh"),
            (X, "Nice to have"),
            (N, "Signal processing background"),
            (N, "Published work at a workshop or conference"),
            (X, "Benefits include housing support and flights."),
        ],
        "reqs": [
            (2, "deep learning models", ["cv:cnns"], "on-cv"),
            (3, "PyTorch or TensorFlow", [], "gap"),
            (4, "OpenCV", ["tool:opencv", HERMES], "proven"),
            (4, "image preprocessing", ["tool:opencv", HERMES], "proven"),
            (5, "reproducing results", [RAG], "related"),
            (9, "Signal processing", ["tool:signal-processing", SENSE], "proven"),
            (10, "Published work", [RAG], "related"),
        ],
    },
    {
        "jd_id": "fx-crescent-bank-ml-intern", "title": "Machine Learning Intern, Risk Analytics", "company": "Crescent Bank", "region": "uae", "family": "ml", "seniority": "intern", "split": "val",
        "lines": [
            (X, "Machine Learning Intern, Risk Analytics"),
            (X, "Crescent Bank is one of the region's largest retail banks."),
            (X, "Key duties"),
            (M, "Build credit-risk models using gradient boosting and logistic regression"),
            (M, "Perform exploratory data analysis and feature engineering on loan data"),
            (M, "Detect anomalies and outliers in transaction streams"),
            (M, "Document models for the validation team"),
            (X, "Qualifications"),
            (M, "Python with scikit-learn, NumPy and pandas"),
            (M, "Good grasp of statistics"),
            (S, "UAE nationals and residents only; no visa sponsorship"),
            (X, "Nice to have"),
            (N, "Experience with MLflow or other MLOps tooling"),
            (N, "Spark"),
        ],
        "reqs": [
            (3, "gradient boosting and logistic regression", [CAR, "tool:scikit-learn"], "related"),
            (4, "exploratory data analysis", ["cv:eda"], "on-cv"),
            (4, "feature engineering", ["cv:feature-engineering"], "on-cv"),
            (5, "anomalies and outliers", [RAG, "cv:outlier-detection"], "proven"),
            (8, "scikit-learn", ["tool:scikit-learn", CAR, IOT], "proven"),
            (8, "NumPy", ["tool:numpy", RAG], "proven"),
            (8, "pandas", ["tool:pandas", CAR, RAG], "proven"),
            (9, "statistics", ["tool:scipy"], "related"),
            (12, "MLflow", [], "gap"),
            (13, "Spark", [], "gap"),
        ],
    },
    {
        "jd_id": "fx-tessellate-agentic-intern", "title": "Agentic AI Intern", "company": "Tessellate", "region": "gcc", "family": "ai", "seniority": "intern", "split": "test",
        "lines": [
            (X, "Agentic AI Intern (Remote, GCC)"),
            (X, "Tessellate is an AI-first consultancy."),
            (X, "What you will do"),
            (M, "Build multi-agent systems where agents delegate tasks to each other"),
            (M, "Give agents long-term memory so they improve across sessions"),
            (M, "Stream model output to the browser with server-sent events"),
            (M, "Connect agents to external tools through MCP or function calling"),
            (X, "Must have"),
            (M, "Experience with at least one LLM provider API (OpenAI, Anthropic, Gemini)"),
            (M, "TypeScript and Node.js"),
            (S, "Open to students graduating 2027–2029"),
            (X, "Nice to have"),
            (N, "Self-hosted models with Ollama"),
            (N, "Vector search"),
            (X, "Fully remote with flexible hours."),
        ],
        "reqs": [
            (3, "agents delegate tasks to each other", ["tool:a2a", "tool:langgraph-js", AGB, "role:technocit", "cv:multi-agent-orchestration"], "proven"),
            (4, "long-term memory", ["tool:agentic-memory", IOT], "proven"),
            (5, "server-sent events", ["tool:sse", AGB], "proven"),
            (6, "MCP or function calling", [], "gap"),
            (8, "LLM provider API", [AGB, "role:technocit"], "proven"),
            (9, "TypeScript", ["tool:typescript", AGB], "proven"),
            (9, "Node.js", ["tool:nodejs-express", AGB], "proven"),
            (12, "Ollama", ["tool:ollama", RAG], "proven"),
            (13, "Vector search", ["tool:vector-embeddings", RAG, IOT], "proven"),
        ],
    },
    {
        "jd_id": "fx-sandline-ds-intern", "title": "Data Science Intern", "company": "Sandline", "region": "global", "family": "data", "seniority": "intern", "split": "test",
        "lines": [
            (X, "Data Science Intern"),
            (X, "Sandline helps utilities forecast demand."),
            (X, "Responsibilities"),
            (M, "Forecast energy demand with time-series models"),
            (M, "Clean sensor data and handle missing values"),
            (M, "Build Streamlit apps so engineers can explore forecasts"),
            (X, "Requirements"),
            (M, "Python, pandas and Matplotlib"),
            (M, "Regression and model evaluation"),
            (S, "Minimum 2 years of experience in a data role"),
            (S, "Must hold a master's degree"),
            (X, "Nice to have"),
            (N, "IoT or sensor fusion experience"),
            (N, "Tableau"),
        ],
        "reqs": [
            (3, "time-series models", [], "gap"),
            (4, "Clean sensor data", [CAR, "role:smartlife", SENSE], "proven"),
            (5, "Streamlit apps", ["tool:streamlit", CAR], "proven"),
            (7, "Python", PY, "proven"),
            (7, "pandas", ["tool:pandas", CAR, RAG], "proven"),
            (7, "Matplotlib", ["cv:matplotlib"], "on-cv"),
            (8, "Regression", [CAR, "cv:regression"], "proven"),
            (12, "IoT", [IOT], "proven"),
            (12, "sensor fusion", ["cv:sensor-fusion"], "on-cv"),
            (13, "Tableau", ["tool:tableau"], "on-cv"),
        ],
    },
]

# The two JDs already in tests/unit/fit.test.ts (lines only).
TEST_LABELS = {
    "ML_INTERN": ("fx-test-ml-intern", "Machine Learning Intern", "Test fixture", "uae", "ml", "train", [X, X, M, X, S, M, M, M, M, X, N, N, N]),
    "BNESIM": ("fx-test-bnesim-analytics", "AI Data Analytics Intern", "BNESIM", "uae", "data", "train", [X, X, M, S, S, X, M, M, X, N, N, N, N]),
}


def prelabel(jd_id: str, text: str) -> list[dict]:
    out = subprocess.run(["npx", "--no-install", "tsx", "scripts/ml-export.ts", "prelabel"], cwd=REPO, input=json.dumps({"jd_id": jd_id, "text": text}), capture_output=True, text=True, check=True).stdout
    return [json.loads(r) for r in out.splitlines() if r.strip()]


def attach_rule(span: str, hits: list[dict]) -> dict | None:
    s = span.lower()
    for h in hits:
        r = h["span"].lower()
        if r in s or s in r:
            return {"key": h["key"], "ids": h["ids"], "level": h["level"]}
    return None


def build(jd: dict, labels: list[str], reqs: list[tuple], text: str, synthetic: bool, source: str) -> dict:
    rows = prelabel(jd["jd_id"], text)
    assert len(rows) == len(labels), f"{jd['jd_id']}: splitter gave {len(rows)} lines, expected {len(labels)}: {[r['text'] for r in rows]}"
    evidence = {e["id"] for e in load_evidence()}
    requirements = []
    for line_no, span, ids, level in reqs:
        assert level in LEVELS and set(ids) <= evidence and (level == "gap") == (not ids), (span, ids, level)
        assert span.lower() in rows[line_no]["text"].lower(), (span, rows[line_no]["text"])
        requirements.append({"line_no": line_no, "span": span, "evidence_ids": ids, "level": level, "rule": attach_rule(span, rows[line_no]["hits"]), "checked": True})
    return {
        **{k: jd[k] for k in ("jd_id", "title", "company", "region", "family", "seniority", "split")},
        "source": source,
        "synthetic": synthetic,
        "fixture": True,
        "lines": [{"line_no": r["line_no"], "text": r["text"], "pre_label": r["pre_label"], "label": lab, "hits": r["hits"]} for r, lab in zip(rows, labels)],
        "requirements": requirements,
        "score": None,
    }


def main() -> None:
    FIXTURE_DIR.mkdir(parents=True, exist_ok=True)
    for old in FIXTURE_DIR.glob("*.json"):
        old.unlink()
    docs = []
    for jd in JDS:
        labels = [lab for lab, _ in jd["lines"]]
        assert set(labels) <= set(LABELS)
        doc = build(jd, labels, jd["reqs"], "\n".join(t for _, t in jd["lines"]), True, "hand-written fixture")
        for got, (_, want) in zip(doc["lines"], jd["lines"]):
            assert got["text"] == want, (got["text"], want)
        docs.append(doc)
    src = (REPO / "tests/unit/fit.test.ts").read_text()
    texts = {"ML_INTERN": re.search(r"const ML_INTERN = `(.*?)`;", src, re.S)[1], "BNESIM": re.search(r"const jd = `(.*?)`;", src, re.S)[1]}
    for key, (jd_id, title, company, region, family, split, labels) in TEST_LABELS.items():
        jd = {"jd_id": jd_id, "title": title, "company": company, "region": region, "family": family, "seniority": "intern", "split": split}
        docs.append(build(jd, labels, [], texts[key], False, "tests/unit/fit.test.ts"))
    for d in docs:
        (FIXTURE_DIR / f"{d['jd_id']}.json").write_text(json.dumps(d, indent=1, ensure_ascii=False) + "\n")
    n_lines = sum(len(d["lines"]) for d in docs)
    n_reqs = sum(len(d["requirements"]) for d in docs)
    print(f"wrote {len(docs)} fixture JDs, {n_lines} lines, {n_reqs} requirement rows to {FIXTURE_DIR.relative_to(REPO)}")


if __name__ == "__main__":
    main()
