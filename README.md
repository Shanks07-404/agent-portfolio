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
| 4 | Reasoning trace + controls: narrated actions, recap, report, forget, undo, plain view | ✅ |
| 5 | Agent identity: `/llms.txt`, A2A 1.0 card + `/a2a`, MCP server at `/mcp` | ✅ |
| 6 | Job-description fit check at `/fit` (rule-based; ML ranker to come) | ✅ |
| 7 | Analytics + outer loop: anonymous counters, `/admin` dashboard with suggestions | ✅ |
| 8 | Launch hardening: security headers, rate limits, link preview images, merge to main | ✅ |

## Asking VT-3

VT-3 answers questions about Vrushank from `knowledge/` only (`src/lib/vt3/ask.ts`): skills with the
project that proves them, graduation, location and work rights, availability, results, internships,
hackathons. Skills on the CV that no project shows yet live in `agent.alsoOnCV`. Anything not on file
gets "I won't claim it" instead of a guess. No LLM, no network call, no cost.

## For other AI tools

- `/llms.txt`: markdown briefing generated from `knowledge/`.
- `/.well-known/agent-card.json`: A2A 1.0 agent card; JSON-RPC `SendMessage` (and 0.3 `message/send`) at `/a2a`.
- `/mcp`: stateless Streamable HTTP MCP server with read-only tools `ask_about_vrushank`, `get_profile`,
  `list_projects`, `get_project`. Checked in e2e with the official MCP client SDK.
- Both endpoints: 16 KB body cap, 60 requests/min per client, counted on the dashboard as "AI agent calls".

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
`demo-ml` is the test-suite example. Companies whose slug starts with `demo-` stay off unless the
build sets `VT3_DEMO=1` (CI does, Vercel doesn't), so they never appear on the live site.

## What VT-3 remembers (browser only)

- `vt3_profile`: persona, interest weights, missions viewed, visit count
- `vt3_sessions`: the last 10 visits (time per module, missions studied, traces opened, commands)
- `vt3_company`: the company a tailored link was opened for
- `vt3_persona` cookie: persona, first-party

"Forget me" (or typing `forget`) clears all of it.

## Your dashboard (`/admin`)

Anonymous totals only: no cookies, no IDs, no free text, and IPs are never stored (they are only
hashed for a one-minute rate limit); visitors with Do Not Track or Global Privacy Control are never counted. Setup on Vercel:

1. **Storage → Create → Upstash (Redis)**, connect it to this project (adds `KV_REST_API_URL` / `KV_REST_API_TOKEN`).
2. **Settings → Environment Variables**: add `ADMIN_KEY` with a long random value (at least 16 characters; shorter keys keep the dashboard locked).
3. Redeploy, open `/admin` and sign in with that password. The session is an httpOnly signed
   cookie scoped to `/admin`, valid 30 days; changing `ADMIN_KEY` signs every session out.
   Nothing on the public site links to `/admin`.

### Tag your links

Apps like Instagram and WhatsApp hide where a visitor came from. Add `?src=` to links you share:
`/?src=ig` (Instagram bio), `/?src=wa`, `/?src=li`, `/?src=careers-fair`. Known tags map to a source;
anything else shows up under "Your tagged links".

Without storage it still works, but counts live in server memory and reset on each deploy.

## Security

- Headers on every response: CSP (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`),
  HSTS, `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy and a locked-down Permissions-Policy.
  Inline scripts are allowed because static pages can't carry nonces (see Next's CSP guide).
- `/admin`: constant-time password check, 10 sign-in attempts per 15 minutes per network, signed
  httpOnly `SameSite=Strict` cookie, `noindex` + `no-store`, not listed in `robots.txt`.
- `/api/t`: same-origin only, 4 KB body cap, 120 events per minute per client, closed schema,
  project and company IDs checked against the knowledge base, open-ended counters capped per day.
- Knowledge links must be `http(s)`; browser memory is validated field by field when read.
- CI runs `npm audit --audit-level=high` and a security test block (headers, CSP violations,
  forged cookies, cross-site posts, corrupted local storage).

## Scripts

```bash
npm run dev                 # local dev server
npm run validate:knowledge  # schema + cross-reference check
npm run check               # lint, typecheck, unit, build, e2e (what CI runs)
```

Locally, Playwright can use a system Chrome: `PW_CHROME_PATH=/usr/bin/google-chrome npm run test:e2e`.
