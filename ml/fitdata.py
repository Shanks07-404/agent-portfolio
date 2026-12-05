"""Shared data layer for the fit-check ranker: paths, label sets, split, loaders.

Storage is one JSON file per job description in ml/data/labels/ (written by the
labelling page). `tables()` flattens them into the four tables described in
ml/data/SCHEMA.md. Standard library only.
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

ML = Path(__file__).resolve().parent
REPO = ML.parent
DATA = ML / "data"
RAW_DIR = DATA / "raw"  # gitignored: raw job-description text
LABEL_DIR = DATA / "labels"  # gitignored: per-JD label files (they contain JD lines)
FIXTURE_DIR = DATA / "fixtures"  # committed: smoke-test JDs only
EVIDENCE_PATH = DATA / "evidence.json"  # generated from knowledge/ by scripts/ml-export.ts

LABELS = ("must", "nice", "screening", "not_asked")
LEVELS = ("proven", "in-work", "related", "on-cv", "gap")
# Today's hand-set credits in src/lib/vt3/fit.ts, kept for the rules baseline.
CREDIT = {"proven": 1.0, "in-work": 0.8, "related": 0.4, "on-cv": 0.5, "gap": 0.0}


def split_for(jd_id: str) -> str:
    """Fixed 70/15/15 split by JD (never by line), stable across runs and machines."""
    h = int(hashlib.sha1(jd_id.encode()).hexdigest(), 16) % 100
    return "train" if h < 70 else "val" if h < 85 else "test"


def load_evidence() -> list[dict]:
    return json.loads(EVIDENCE_PATH.read_text())


def load_docs(*dirs: Path) -> list[dict]:
    docs = []
    for d in dirs or (LABEL_DIR,):
        docs += [json.loads(p.read_text()) for p in sorted(d.glob("*.json"))]
    return docs


def tables(docs: list[dict]) -> dict[str, list[dict]]:
    """Flatten per-JD files into jds / lines / requirements / scores (SCHEMA.md).

    Only human-confirmed labels are kept: a line with label None, or a
    requirement row not marked checked, is not ground truth.
    """
    jds, lines, reqs, scores = [], [], [], []
    for d in docs:
        jds.append({k: d.get(k) for k in ("jd_id", "title", "company", "region", "family", "seniority", "split", "synthetic")})
        for ln in d["lines"]:
            if ln["label"] is None:
                continue
            lines.append({"jd_id": d["jd_id"], "split": d["split"], "line_no": ln["line_no"], "text": ln["text"], "label": ln["label"], "pre_label": ln["pre_label"], "synthetic": bool(d.get("synthetic"))})
        for r in d["requirements"]:
            if r.get("checked"):
                reqs.append({"jd_id": d["jd_id"], "split": d["split"], **{k: r[k] for k in ("line_no", "span", "evidence_ids", "level")}, "line": d["lines"][r["line_no"]]["text"], "rule": r.get("rule")})
        if d.get("score"):
            scores.append({"jd_id": d["jd_id"], "split": d["split"], "rater": d["score"].get("rater", "shanks"), **{k: d["score"].get(k) for k in ("value", "band", "note")}})
    return {"jds": jds, "lines": lines, "requirements": reqs, "scores": scores}


if __name__ == "__main__":
    # python ml/fitdata.py  ->  ml/data/tables/{jds,lines,requirements,scores}.jsonl (gitignored)
    out = DATA / "tables"
    out.mkdir(parents=True, exist_ok=True)
    for name, rows in tables(load_docs()).items():
        (out / f"{name}.jsonl").write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows))
        print(f"{name}: {len(rows)}")
