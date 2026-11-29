# agent-portfolio

The portfolio of Vrushank Tipnis, run by **VT-3**: a personal AI agent with a holographic HUD.
VT-3 learns who is visiting and what they have looked at, tunes what it shows, and remembers
returning visitors. Everything it learns stays in the visitor's own browser.

## Status

| Phase | Scope | Status |
|---|---|---|
| 0 | Foundation: Next.js, knowledge schema, CI | ✅ |
| 1 | UI: VT-3 HUD (core, scan, principal, command line, module panels) | ✅ |
| 2 | Entry adaptation: `?as=` persona links, `/for/<company>` tailored links | ✅ |
| 3 | Behaviour engine: persona tuning, attention learning, session memory, coverage | ✅ |
| 4 | Reasoning trace + controls: narrated actions, recap, report, forget | ✅ (undo / deterministic mode pending) |
| 5 | Agent identity layer (A2A card, llms.txt, MCP) | ⏳ |
| 6 | JD fit report | ⏳ |
| 7 | Analytics + outer loop: anonymous counters, `/admin` dashboard with suggestions | ✅ |
| 8 | Launch hardening (merge, OG images, headers) | ⏳ |

## Knowledge base

All content lives in `knowledge/*.json`, validated by a Zod schema (`src/lib/knowledge/schema.ts`)
before every build, including cross-references. An invalid knowledge base fails the build.
Entries marked `"status": "draft"` show in dev and preview deploys, never in production.

### Add a tailored application link

Add an entry to `knowledge/companies.json`, push, and send `https://<site>/for/<slug>`:

```json
"acme-ml": {
  "company": "Acme",
  "role": "ml",
  "roleTitle": "ML Engineering Intern",
  "why": "One or two lines on why this company.",
  "pin": ["rag-ids-integrity", "car-price-pipeline"],
  "jdKeywords": ["scikit-learn"],
  "active": true
}
```

VT-3 greets the company by name and pins those missions to the top of Projects.
`demo-ml` is a working example; set it to `"active": false` before launch.

## What VT-3 remembers (browser only)

- `vt3_profile`: persona, interest weights, missions viewed, visit count
- `vt3_sessions`: the last 10 visits (time per module, missions studied, traces opened, commands)
- `vt3_company`: the company a tailored link was opened for
- `vt3_persona` cookie: persona, first-party

"Forget me" (or typing `forget`) clears all of it.

## Your dashboard (`/admin`)

Anonymous totals only: no cookies, no IDs, no IPs, no free text; visitors with Do Not Track or
Global Privacy Control are never counted. Setup on Vercel:

1. **Storage → Create → Upstash (Redis)**, connect it to this project (adds `KV_REST_API_URL` / `KV_REST_API_TOKEN`).
2. **Settings → Environment Variables**: add `ADMIN_KEY` with a long random value.
3. Redeploy, open `/admin` and sign in with that password. The session is an httpOnly signed
   cookie scoped to `/admin`, valid 30 days; changing `ADMIN_KEY` signs every session out.
   Nothing on the public site links to `/admin`.

### Tag your links

Apps like Instagram and WhatsApp hide where a visitor came from. Add `?src=` to links you share:
`/?src=ig` (Instagram bio), `/?src=wa`, `/?src=li`, `/?src=careers-fair`. Known tags map to a source;
anything else shows up under "Your tagged links".

Without storage it still works, but counts live in server memory and reset on each deploy.

## Scripts

```bash
npm run dev                 # local dev server
npm run validate:knowledge  # schema + cross-reference check
npm run check               # lint, typecheck, unit, build, e2e (what CI runs)
```

Locally, Playwright can use a system Chrome: `PW_CHROME_PATH=/usr/bin/google-chrome npm run test:e2e`.
