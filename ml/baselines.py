"""Step 3 baselines for the fit-check ranker.

    python ml/baselines.py                       # your labels in ml/data/labels/
    python ml/baselines.py --fixtures            # smoke run on ml/data/fixtures/
    python ml/baselines.py --embedder tfidf      # no model download (offline)

Two comparisons, both scored on the held-out test split (split by JD):

1. Line classifier (must / nice / screening / not_asked)
   - rules: the label the site's rules give today (pre_label)
   - TF-IDF + logistic regression on the line, plus the nearest heading above it
2. Requirement -> evidence matcher
   - exact: the rules' own hit (tool names, aliases, 8 capability regexes, CV phrases)
   - embedding: cosine similarity between the requirement and every evidence item
     generated from knowledge/; below a threshold tuned on train+val it is a gap

Writes ml/results/baselines[-fixtures].{json,md}. 95% intervals come from a
bootstrap over test JDs, since lines from one JD are not independent.
"""
from __future__ import annotations

import argparse
import json
import re
from collections import defaultdict
from pathlib import Path

import numpy as np
from scipy.sparse import hstack
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score
from sklearn.preprocessing import normalize

from fitdata import CREDIT, FIXTURE_DIR, LABEL_DIR, LABELS, LEVELS, ML, load_docs, load_evidence, tables

RESULTS = ML / "results"
MINILM = "sentence-transformers/all-MiniLM-L6-v2"
rng = np.random.default_rng(0)


# ---------- shared ----------

def bootstrap(by_jd: dict[str, list], metric, n: int = 1000) -> tuple[float, float]:
    """95% interval of metric(rows) resampling whole JDs."""
    ids = list(by_jd)
    if len(ids) < 2:
        return (float("nan"), float("nan"))
    vals = []
    for _ in range(n):
        rows = [r for i in rng.choice(ids, len(ids)) for r in by_jd[i]]
        vals.append(metric(rows))
    return tuple(float(x) for x in np.nanpercentile(vals, [2.5, 97.5]))


def group(rows: list[dict]) -> dict[str, list[dict]]:
    g = defaultdict(list)
    for r in rows:
        g[r["jd_id"]].append(r)
    return g


# ---------- 1. line classifier ----------

HEADINGISH = re.compile(r":\s*$")


def with_context(lines: list[dict]) -> list[str]:
    """Line text plus the nearest short line above it (usually its section heading),
    as ctx_-prefixed tokens. Available at inference: no labels are used."""
    by_jd = group(lines)
    out = {}
    for jd_lines in by_jd.values():
        head = ""
        for ln in sorted(jd_lines, key=lambda r: r["line_no"]):
            out[(ln["jd_id"], ln["line_no"])] = f"{ln['text']} " + " ".join(f"ctx_{w}" for w in re.findall(r"[a-z]+", head.lower()))
            words = ln["text"].split()
            if len(words) <= 5 or HEADINGISH.search(ln["text"]):
                head = ln["text"]
    return [out[(r["jd_id"], r["line_no"])] for r in lines]


def macro_f1(rows, key="pred"):
    return f1_score([r["label"] for r in rows], [r[key] for r in rows], labels=list(LABELS), average="macro", zero_division=0)


def line_classifier(lines: list[dict], allow_synthetic_test: bool) -> dict:
    train = [r for r in lines if r["split"] == "train"]
    val = [r for r in lines if r["split"] == "val"]
    test = [r for r in lines if r["split"] == "test" and (allow_synthetic_test or not r["synthetic"])]
    if not train or not test:
        return {"skipped": f"need labelled lines in train and test (have {len(train)} / {len(test)})"}

    word = TfidfVectorizer(ngram_range=(1, 2), min_df=1, sublinear_tf=True, token_pattern=r"(?u)\b\w[\w+#.-]*\b")
    char = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=1, sublinear_tf=True)

    def fit(rows):
        x = with_context(rows)
        return hstack([word.fit_transform(x), char.fit_transform([r["text"] for r in rows])]).tocsr()

    def tf(rows):
        return hstack([word.transform(with_context(rows)), char.transform([r["text"] for r in rows])]).tocsr()

    # pick C on val (or train CV-free fallback when val is empty)
    best_c, best = 1.0, -1.0
    if val:
        xtr = fit(train)
        for c in (0.3, 1, 3, 10, 30):
            m = LogisticRegression(C=c, class_weight="balanced", max_iter=2000).fit(xtr, [r["label"] for r in train])
            s = f1_score([r["label"] for r in val], m.predict(tf(val)), labels=list(LABELS), average="macro", zero_division=0)
            if s > best:
                best_c, best = c, s
    fitrows = train + val  # refit on train+val with the chosen C
    model = LogisticRegression(C=best_c, class_weight="balanced", max_iter=2000).fit(fit(fitrows), [r["label"] for r in fitrows])
    pred = model.predict(tf(test))
    for r, p in zip(test, pred):
        r["pred_lr"], r["pred_rules"] = p, r["pre_label"]

    by_jd = group(test)
    per_class = {
        name: dict(zip(LABELS, f1_score([r["label"] for r in test], [r[k] for r in test], labels=list(LABELS), average=None, zero_division=0).round(3).tolist()))
        for name, k in (("rules", "pred_rules"), ("tfidf_lr", "pred_lr"))
    }
    out = {"n_train": len(train), "n_val": len(val), "n_test": len(test), "test_jds": len(by_jd), "C": best_c, "per_class_f1": per_class}
    for name, k in (("rules", "pred_rules"), ("tfidf_lr", "pred_lr")):
        out[name] = {"macro_f1": round(macro_f1(test, k), 3), "ci95": [round(x, 3) for x in bootstrap(by_jd, lambda rows, k=k: macro_f1(rows, k))]}
    out["delta_ci95"] = [round(x, 3) for x in bootstrap(by_jd, lambda rows: macro_f1(rows, "pred_lr") - macro_f1(rows, "pred_rules"))]
    out["confusions"] = [{"text": r["text"], "gold": r["label"], "rules": r["pred_rules"], "lr": r["pred_lr"]} for r in test if r["pred_lr"] != r["label"] or r["pred_rules"] != r["label"]]
    return out


# ---------- 2. matcher ----------

class Embedder:
    def __init__(self, kind: str, corpus: list[str]):
        self.kind = kind
        if kind == "minilm":
            from sentence_transformers import SentenceTransformer  # heavy import only when used

            self.model = SentenceTransformer(MINILM)
        else:
            self.vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True).fit(corpus)

    def __call__(self, texts: list[str]) -> np.ndarray:
        if self.kind == "minilm":
            return self.model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
        return normalize(self.vec.transform(texts)).toarray()


QUERY = "span"


def query(r: dict) -> str:
    """The requirement in the job's words. "span+line" adds the whole line for context,
    which hurts when one line lists several skills ("Python, pandas and Matplotlib")."""
    if QUERY == "span" or r["span"].lower() == r["line"].lower():
        return r["span"]
    return f"{r['span']}. {r['line']}"


def matcher(reqs: list[dict], embedder_kind: str, allow_synthetic_test: bool, synthetic_jds: set[str]) -> dict:
    test = [r for r in reqs if r["split"] == "test" and (allow_synthetic_test or r["jd_id"] not in synthetic_jds)]
    tune = [r for r in reqs if r["split"] in ("train", "val")]
    if not test:
        return {"skipped": "need checked requirement rows in the test split"}
    ev = load_evidence()
    emb = Embedder(embedder_kind, [e["text"] for e in ev] + [query(r) for r in tune])
    E = emb([e["text"] for e in ev])

    def predict(rows):
        if not rows:
            return
        Q = emb([query(r) for r in rows])
        S = Q @ E.T
        for r, s in zip(rows, S):
            j = int(np.argmax(s))
            r["emb_top"], r["emb_sim"], r["emb_level_if_match"] = ev[j]["id"], float(s[j]), ev[j]["level"]

    predict(tune)
    predict(test)

    # threshold: below it the embedding matcher calls the requirement a gap
    cands = sorted({round(r["emb_sim"], 3) for r in tune}) or [0.5]
    def acc(rows, t):
        return np.mean([(r["emb_level_if_match"] if r["emb_sim"] >= t else "gap") == r["level"] for r in rows]) if rows else 0
    thr = max(cands, key=lambda t: acc(tune, t)) if tune else 0.5

    for r in test:
        r["emb_pred"] = r["emb_top"] if r["emb_sim"] >= thr else None
        r["emb_lvl"] = r["emb_level_if_match"] if r["emb_pred"] else "gap"
        rule = r.get("rule")
        r["ex_pred"] = rule["ids"][0] if rule and rule["level"] != "gap" and rule["ids"] else None
        r["ex_lvl"] = rule["level"] if rule else "gap"

    def p_at_1(rows, k):
        hits = [r for r in rows if r["evidence_ids"]]
        return float(np.mean([r[f"{k}_pred"] in r["evidence_ids"] for r in hits])) if hits else float("nan")

    def level_acc(rows, k):
        return float(np.mean([r[f"{k}_lvl"] == r["level"] for r in rows]))

    def credit_mae(rows, k):
        return float(np.mean([abs(CREDIT[r[f"{k}_lvl"]] - CREDIT[r["level"]]) for r in rows]))

    def gap_recall(rows, k):
        g = [r for r in rows if r["level"] == "gap"]
        return float(np.mean([r[f"{k}_lvl"] == "gap" for r in g])) if g else float("nan")

    def found(rows, k):
        # share of non-gap requirements where the method found any evidence at all
        hits = [r for r in rows if r["evidence_ids"]]
        return float(np.mean([r[f"{k}_pred"] is not None for r in hits])) if hits else float("nan")

    by_jd = group(test)
    out = {"embedder": MINILM if embedder_kind == "minilm" else "tfidf-char (offline fallback)", "query": QUERY, "threshold": round(thr, 3), "n_test": len(test), "test_jds": len(by_jd), "n_tune": len(tune)}
    for name, k in (("exact", "ex"), ("embedding", "emb")):
        m = {}
        for mname, f in (("precision_at_1", p_at_1), ("coverage", found), ("level_accuracy", level_acc), ("gap_recall", gap_recall), ("credit_mae", credit_mae)):
            m[mname] = round(f(test, k), 3)
            m[mname + "_ci95"] = [round(x, 3) for x in bootstrap(by_jd, lambda rows, f=f, k=k: f(rows, k))]
        out[name] = m
    out["errors"] = [
        {"span": r["span"], "gold": r["evidence_ids"][:3], "level": r["level"], "exact": [r["ex_pred"], r["ex_lvl"]], "embedding": [r["emb_pred"], r["emb_lvl"], round(r["emb_sim"], 3)]}
        for r in test
        if r["ex_lvl"] != r["level"] or r["emb_lvl"] != r["level"] or (r["evidence_ids"] and (r["ex_pred"] not in r["evidence_ids"] or r["emb_pred"] not in r["evidence_ids"]))
    ]
    return out


# ---------- report ----------

def fmt(v, ci):
    return f"{v:.3f} [{ci[0]:.2f}, {ci[1]:.2f}]" if ci and ci[0] == ci[0] else f"{v:.3f}"


def markdown(res: dict) -> str:
    lc, mt = res["line_classifier"], res["matcher"]
    md = [f"# Baselines ({res['data']})", "", res["note"], ""]
    md += ["## Line classifier (test split)", ""]
    if "skipped" in lc:
        md += [f"_Skipped: {lc['skipped']}_", ""]
    else:
        md += [f"{lc['n_test']} lines from {lc['test_jds']} JDs; trained on {lc['n_train']} + {lc['n_val']} val lines; C={lc['C']}.", "",
               "| Model | Macro-F1 [95% CI] | " + " | ".join(LABELS) + " |", "|---|---|" + "---|" * len(LABELS)]
        for name, label in (("rules", "Rules (today)"), ("tfidf_lr", "TF-IDF + LR")):
            pc = lc["per_class_f1"][name]
            md.append(f"| {label} | {fmt(lc[name]['macro_f1'], lc[name]['ci95'])} | " + " | ".join(f"{pc[c]:.2f}" for c in LABELS) + " |")
        md += ["", f"Difference (LR − rules), 95% CI: [{lc['delta_ci95'][0]:.2f}, {lc['delta_ci95'][1]:.2f}]", ""]
    md += ["## Requirement → evidence matcher (test split)", ""]
    if "skipped" in mt:
        md += [f"_Skipped: {mt['skipped']}_", ""]
    else:
        md += [f"{mt['n_test']} requirements from {mt['test_jds']} JDs. Embedder: {mt['embedder']}, query: {mt['query']}; gap threshold {mt['threshold']} (tuned on {mt['n_tune']} train+val rows).", "",
               "| Method | P@1 | Coverage | Level acc. | Gap recall | Credit MAE ↓ |", "|---|---|---|---|---|---|"]
        for name, label in (("exact", "Exact match (rules)"), ("embedding", "Embedding")):
            m = mt[name]
            md.append(f"| {label} | " + " | ".join(fmt(m[k], m[k + "_ci95"]) for k in ("precision_at_1", "coverage", "level_accuracy", "gap_recall", "credit_mae")) + " |")
        md += ["", "P@1: top evidence is one the labeller accepted (non-gap rows). Coverage: any evidence found for non-gap rows. Credit MAE: |credit(pred level) − credit(gold level)| with today's credits.", ""]
    return "\n".join(md)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fixtures", action="store_true", help="use the committed smoke fixtures instead of ml/data/labels")
    ap.add_argument("--embedder", choices=("minilm", "tfidf"), default="minilm")
    ap.add_argument("--query", choices=("span", "span+line"), default="span", help="what the matcher embeds per requirement")
    args = ap.parse_args()
    global QUERY
    QUERY = args.query

    docs = load_docs(FIXTURE_DIR if args.fixtures else LABEL_DIR)
    if not docs:
        raise SystemExit(f"No labelled JDs in {LABEL_DIR}. Label some with ml/label/serve.py, or run with --fixtures.")
    t = tables(docs)
    synthetic = {d["jd_id"] for d in docs if d.get("synthetic")}
    allow = args.fixtures  # synthetic JDs never count as test data on real runs
    res = {
        "data": "fixtures (smoke test)" if args.fixtures else f"labels: {len(docs)} JDs",
        "note": "Smoke run on hand-written fixtures: checks the pipeline, says nothing about real performance." if args.fixtures else "Synthetic JDs excluded from the test split.",
        "line_classifier": line_classifier(t["lines"], allow),
        "matcher": matcher(t["requirements"], args.embedder, allow, synthetic),
    }
    RESULTS.mkdir(exist_ok=True)
    stem = "baselines-fixtures" if args.fixtures else "baselines"
    (RESULTS / f"{stem}.json").write_text(json.dumps(res, indent=1, ensure_ascii=False) + "\n")
    (RESULTS / f"{stem}.md").write_text(markdown(res) + "\n")
    print(markdown(res))
    print(f"\nwrote {RESULTS.relative_to(ML.parent)}/{stem}.{{md,json}}")


if __name__ == "__main__":
    main()
