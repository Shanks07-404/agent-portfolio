# ML fit-check ranker

A learned replacement for the hand-written rules in `src/lib/vt3/fit.ts`, which grade a pasted job description against Vrushank's evidence. Plan: three learned parts (line classifier, requirement → evidence matcher, calibrated scorer) plus a ranking of projects and gaps, all running in the browser so the job description never leaves it. The rules stay as the fallback.

Status: **steps 1–3** of the plan: label schema, labelling page, baselines. No model ships to the site yet.

## Layout

| Path | What |
|---|---|
| `data/SCHEMA.md` | label schema and labelling guide |
| `data/evidence.json` | everything the matcher may point at, generated from `knowledge/` |
| `data/fixtures/` | 9 hand-labelled JDs for smoke tests (7 synthetic). Not a benchmark |
| `data/raw/`, `data/labels/`, `data/tables/` | your JDs and labels (gitignored) |
| `label/` | local labelling page |
| `fitdata.py` | paths, label sets, split, loaders |
| `baselines.py` | step 3: rules vs TF-IDF + LR; exact match vs embedding matcher |
| `results/` | baseline tables |
| `../scripts/ml-export.ts` | bridge to the site's rules: evidence catalogue and pre-labels |

## Setup

```bash
npm ci                                   # the labeller calls the site's rules through tsx
python3 -m venv ml/.venv && source ml/.venv/bin/activate
pip install -r ml/requirements-embed.txt # or ml/requirements.txt without the MiniLM matcher
```

## Label

```bash
python ml/label/serve.py                 # http://127.0.0.1:8765
```

1. **+ Add job description**: paste it as copied, fill in title/company/region/family/seniority. The rules pre-label every line (`must?` in a dashed pill).
2. Lines: `j`/`k` to move, `Enter` to accept the pre-label, `1`–`4` to set must / nice / screening / not_asked. `*` marks lines where you overrode the rules.
3. Requirements (right panel): rows the rules found are pre-filled; fix the span to the job's own words, the evidence and the level, then tick ✓ (or press `x` for all on the line). `a` adds a requirement the rules missed.
4. Your 0–100 fit score at the top (skills only).

Target for the first batch: 50 JDs with every line labelled, requirements ticked on about half of them, and a score on all 50. Everything stays in `ml/data/` on your machine; the server only listens on 127.0.0.1.

## Run the baselines

```bash
python ml/baselines.py                   # your labels, MiniLM matcher
python ml/baselines.py --embedder tfidf  # offline: char TF-IDF instead of MiniLM
python ml/baselines.py --fixtures --embedder tfidf   # smoke test (CI runs this)
python -m unittest discover -s ml/tests
```

`--query span+line` makes the matcher embed the whole line around each requirement; the default embeds only the span, which did better on the fixtures (lines that list several skills pull the match toward the wrong one).

## Metrics

- **Line classifier**: macro-F1 over the four labels on the test split, per-class F1, and a 95% bootstrap interval resampling whole JDs (lines from one JD aren't independent).
- **Matcher**: P@1 (top evidence is one you accepted, non-gap rows), coverage (found any evidence), level accuracy, gap recall, credit MAE (|credit(predicted level) − credit(true level)| with today's credits: the error each requirement adds to the score).

Results so far: only the smoke run on fixtures (`results/baselines-fixtures.md`), which shows the pipeline works, not how good anything is. Real numbers come after the first 50 JDs.
