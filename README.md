# agent-portfolio

The portfolio of Vrushank Tipnis, AI/ML engineer. The home page is a 3D night loft (Three.js,
source in `loft/`, built into `public/loft/`). Visitors walk around his projects and research and
ask **VT-3**, his agent, by typing straight onto the loft's main monitor. Recruiters get a one-page
quick view at `/quick` and the CV from the header.

## Asking VT-3

Open the monitor (or tap it) and type; the question and answer appear on the screen itself, with the
records it searched and the sources it used. On phones and tablets the on-screen keyboard opens and the
view shifts up to keep the screen visible. Commands: `help`, `clear`, `cv`, `quick`, `exit`.

Answers come from `knowledge/` only (`src/lib/vt3/ask.ts`, served by `POST /api/ask`, same-origin,
40 requests per minute per client): skills with the project that proves them, graduation, location and
work rights, availability, results, internships, hackathons. Anything not on file gets "I won't claim
it" instead of a guess. No LLM, no network call, no cost.

The old HUD pages (`/ask`, `/projects`, `/experience`, `/skills`, `/research`, `/contact`, `/fit`,
`/for/<company>`) were removed; their addresses redirect to the loft.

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
- `/api/ask`: same-origin only, questions capped at 300 characters, 40 per minute per client.
- CI runs `npm audit --audit-level=high` and a security test block (headers, CSP violations,
  forged cookies, cross-site posts).

## Scripts

```bash
npm run dev                 # local dev server
npm run validate:knowledge  # schema + cross-reference check
npm run check               # lint, typecheck, unit, build, e2e (what CI runs)
```

Locally, Playwright can use a system Chrome: `PW_CHROME_PATH=/usr/bin/google-chrome npm run test:e2e`.
