import { answer, originOf, RECORD_COUNT } from "@/lib/agent/core";
import { underLimit } from "@/lib/analytics/limit";

/**
 * The loft's monitor asks VT-3 here. Answers come only from what's on file
 * (the same engine as the MCP and A2A endpoints); nothing is stored, and the
 * IP is used, hashed, only for a short rate limit.
 */
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return json({ error: "same-origin only" }, 403);
  if (!(await underLimit(req.headers, "ask", Number(process.env.VT3_ASK_LIMIT ?? 40), 60))) return json({ error: "Too many questions in a minute. Try again shortly." }, 429);
  let q = "";
  try {
    const body = await req.json();
    q = typeof body?.q === "string" ? body.q : "";
  } catch {
    return json({ error: "Send JSON: { q }" }, 400);
  }
  q = q.replace(/\s+/g, " ").trim().slice(0, 300);
  if (!q) return json({ error: "Empty question" }, 400);
  const a = answer(q, originOf(req));
  return json({ ...a, records: RECORD_COUNT });
}
