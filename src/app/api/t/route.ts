import { Event, fieldsFor } from "@/lib/analytics/events";
import { fieldCount, increment } from "@/lib/analytics/store";
import { underLimit } from "@/lib/analytics/limit";
import { knowledge } from "@/lib/knowledge";

/**
 * Anonymous event sink. Accepts a single event or a small batch, validates
 * every field against a closed schema, and only ever increments counters.
 * No cookies or user agents are read; the IP is only used, hashed, for a
 * one-minute rate limit and is never stored with the counts.
 */
const MAX_BYTES = 4096;
const MAX_FIELDS_PER_DAY = 1500; // caps open-ended counters (referrer sites, ?src tags)

const PROJECTS = new Set(knowledge.projects.map((p) => p.id));
const COMPANIES = new Set(Object.entries(knowledge.companies).filter(([, c]) => c.active).map(([s]) => s));

const empty = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

function sameSite(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

function known(e: Event) {
  if (e.t === "mission" || e.t === "trace") return PROJECTS.has(e.id);
  if (e.t === "company") return COMPANIES.has(e.slug);
  return true;
}

export async function POST(req: Request) {
  if (!sameSite(req)) return empty(403);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return empty(413);
  if (!(await underLimit(req.headers, "t", Number(process.env.VT3_EVENT_LIMIT) || 120, 60))) return empty(429);

  const text = await req.text();
  if (text.length > MAX_BYTES) return empty(413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return empty(400);
  }

  const list = Array.isArray(body) ? body.slice(0, 20) : [body];
  let fields: [string, number][] = [];
  for (const item of list) {
    const e = Event.safeParse(item);
    if (e.success && known(e.data)) fields.push(...fieldsFor(e.data));
  }
  if (!fields.length) return empty(400);

  try {
    if (fields.some(([f]) => f.startsWith("site:") || f.startsWith("tag:"))) {
      if ((await fieldCount()) >= MAX_FIELDS_PER_DAY) fields = fields.filter(([f]) => !f.startsWith("site:") && !f.startsWith("tag:"));
    }
    await increment(fields);
  } catch {
    return empty(503);
  }
  return empty(204);
}

export function GET() {
  return empty(405);
}
