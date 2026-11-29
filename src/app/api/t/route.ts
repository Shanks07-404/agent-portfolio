import { Event, fieldsFor } from "@/lib/analytics/events";
import { increment } from "@/lib/analytics/store";

/**
 * Anonymous event sink. Accepts a single event or a small batch, validates
 * every field against a closed schema, and only ever increments counters.
 * Nothing about the request (IP, user agent, cookies) is read or stored.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new Response(null, { status: 400 });
  }
  const list = Array.isArray(body) ? body.slice(0, 20) : [body];
  const fields: [string, number][] = [];
  for (const item of list) {
    const e = Event.safeParse(item);
    if (e.success) fields.push(...fieldsFor(e.data));
  }
  if (!fields.length) return new Response(null, { status: 400 });
  try {
    await increment(fields);
  } catch {
    return new Response(null, { status: 503 });
  }
  return new Response(null, { status: 204 });
}
