# agent-portfolio

A self-adaptive portfolio. The site presents its author as a deployable agent and runs a MAPE-K loop
(Monitor → Analyze → Plan → Execute over shared Knowledge) that adapts the page to each visitor.

## Phases

| Phase | Scope | Status |
|---|---|---|
| 0 | Foundation: Next.js, knowledge schema, CI | ✅ |
| 1 | Static Agent Datasheet (default layout) | ✅ |
| 2 | Entry adaptation at the edge (`/for/<slug>`, `?role=`) | |
| 3 | Client behavior engine (MAPE loop) | |
| 4 | Reasoning trace + operator controls | |
| 5 | Agent identity layer (A2A card, llms.txt, MCP) | |
| 6 | JD fit report | |
| 7 | Analytics + outer loop | |
| 8 | Launch hardening | |

## Knowledge base

All content lives in `knowledge/*.json` and is validated by a Zod schema (`src/lib/knowledge/schema.ts`)
before every build, including cross-references (project → tools, evidence → projects, company pins → projects).
An invalid knowledge base fails the build.

### Add a tailored application link

Add an entry to `knowledge/companies.json`, push, and send `https://<site>/for/<slug>`:

```json
"acme-ml": {
  "company": "Acme",
  "role": "ml",
  "roleTitle": "ML Engineering Intern",
  "why": "One or two lines on why this company.",
  "pin": ["rag-ids-integrity"],
  "jdKeywords": ["PyTorch"]
}
```

## Draft content

Any project, eval or failure-log entry with `"status": "draft"` is shown in local dev and Vercel preview
deploys but never in production. Flip it to `"final"` once the claim is confirmed.

## Scripts

```bash
npm run dev                 # local dev server
npm run validate:knowledge  # schema + cross-reference check
npm run check               # lint, typecheck, unit, build, e2e (what CI runs)
```

Locally, Playwright can use a system Chrome: `PW_CHROME_PATH=/usr/bin/google-chrome npm run test:e2e`.

## Deploy

Import the repo in Vercel (framework: Next.js, no settings changes). `prebuild` validates the knowledge base on every deploy.
