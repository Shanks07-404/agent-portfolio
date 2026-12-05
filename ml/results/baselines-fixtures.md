# Baselines (fixtures (smoke test))

Smoke run on hand-written fixtures: checks the pipeline, says nothing about real performance.

## Line classifier (test split)

29 lines from 2 JDs; trained on 74 + 26 val lines; C=30.

| Model | Macro-F1 [95% CI] | must | nice | screening | not_asked |
|---|---|---|---|---|---|
| Rules (today) | 0.837 [0.76, 0.90] | 0.76 | 1.00 | 0.86 | 0.73 |
| TF-IDF + LR | 0.892 [0.79, 1.00] | 0.91 | 0.75 | 1.00 | 0.91 |

Difference (LR − rules), 95% CI: [0.03, 0.10]

## Requirement → evidence matcher (test split)

19 requirements from 2 JDs. Embedder: tfidf-char (offline fallback), query: span; gap threshold 0.162 (tuned on 44 train+val rows).

| Method | P@1 | Coverage | Level acc. | Gap recall | Credit MAE ↓ |
|---|---|---|---|---|---|
| Exact match (rules) | 0.765 [0.67, 0.88] | 0.824 [0.78, 0.88] | 0.842 [0.80, 0.89] | 1.000 [1.00, 1.00] | 0.158 [0.11, 0.20] |
| Embedding | 0.882 [0.78, 1.00] | 0.941 [0.89, 1.00] | 0.842 [0.70, 1.00] | 1.000 [1.00, 1.00] | 0.105 [0.00, 0.20] |

P@1: top evidence is one the labeller accepted (non-gap rows). Coverage: any evidence found for non-gap rows. Credit MAE: |credit(pred level) − credit(gold level)| with today's credits.

