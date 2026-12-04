# Label schema

Storage: one JSON file per job description in `ml/data/labels/<jd_id>.json`, written by the labelling page (`ml/label/serve.py`). `python ml/fitdata.py` flattens them into the four tables below (`ml/data/tables/*.jsonl`). Only confirmed labels count: a line with `label: null` or a requirement row without `checked: true` is not ground truth.

Raw text (`ml/data/raw/`), label files and tables are **gitignored**: they contain job-description text whose licence is unclear. The repo keeps code, the evidence catalogue, results and the small fixture set.

## A. jds

| field | values |
|---|---|
| `jd_id` | slug of company + title, unique |
| `title`, `company`, `source` | free text (`source`: where it was copied from, e.g. "LinkedIn, Dec 2026") |
| `region` | `uae` · `gcc` · `global` |
| `family` | `ml` · `data` · `ai` · `swe` · `backend` |
| `seniority` | `intern` · `junior` · `mid+` |
| `split` | `train` · `val` · `test`, from a hash of `jd_id` (≈70/15/15), fixed forever, so no line of one JD lands in two splits |
| `synthetic` | true for hand-written or generated JDs; these never enter the test split on real runs |

## B. lines (every line, ≈3–5k)

Lines come from the site's own splitter (`lines()` in `src/lib/vt3/fit.ts`), so training and inference see the same units.

| field | values |
|---|---|
| `jd_id`, `line_no`, `text` | |
| `pre_label` | what the rules say today (`ruleLines()`), kept as the baseline |
| `label` | `must` · `nice` · `screening` · `not_asked` |

How to label:
- **must**: something the candidate must have or do, including responsibility lines ("You will build dashboards") unless the section says they're optional.
- **nice**: preferred / bonus / nice-to-have / "a plus".
- **screening**: eligibility facts that aren't skills: years of experience, degree, graduation year, location, visa or work rights, contract length or schedule. These feed the facts panel, never the skill score.
- **not_asked**: job title, headings, company blurb, perks and benefits, EEO text, how to apply, anything about the company rather than the candidate.
- A line that mixes a skill and a screening fact ("BSc in CS with strong Python") is **must**: the skill is what gets scored; the facts parser reads the whole JD anyway.

## C. requirements (a subset, ≈500)

One row per thing asked. A line can hold several ("Python, SQL and Power BI" → 3 rows).

| field | values |
|---|---|
| `jd_id`, `line_no` | the line it sits on |
| `span` | the job's own words for the requirement ("vector stores", not "Vector embeddings") |
| `evidence_ids` | every item in `ml/data/evidence.json` that would honestly count; `[]` for a gap |
| `level` | `proven` · `in-work` · `related` · `on-cv` · `gap` (same as `Evidence` in `fit.ts`) |
| `rule` | what the rules matched for this span (`key`, `ids`, `level`), or null if they missed it |

Evidence ids are a closed set generated from `knowledge/` (`npx tsx scripts/ml-export.ts evidence`): `project:<id>` (10), `role:<id>` (3), `tool:<id>` (32), `cv:<slug>` (12, from `alsoOnCV`). The labeller rejects anything else, so the model can only ever point at evidence that's on file.

Levels:
- **proven**: a project, internship result or listed tool with a project behind it shows it.
- **in-work**: it comes up in an internship but no project shows it.
- **related**: adjacent evidence, not the thing itself (regression models for "credit-risk models"; network-traffic research for "telecom data").
- **on-cv**: only claimed on the CV / skills list.
- **gap**: nothing on file.

## D. scores

| field | values |
|---|---|
| `jd_id`, `rater` | `rater` is `shanks` for now (no second rater yet) |
| `value` | 0–100, "how good a fit is he for this job", judged on skills only, ignoring screening facts |
| `band` | derived: ≥75 strong, ≥55 good, ≥35 partial, else weak (same bands as `fit.ts`) |
| `note` | optional, why |
