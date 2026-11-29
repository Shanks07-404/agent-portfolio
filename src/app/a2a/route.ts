import { randomUUID } from "node:crypto";
import { answer, originOf, PUBLIC_CORS } from "@/lib/agent/core";
import { underLimit } from "@/lib/analytics/limit";
import { increment } from "@/lib/analytics/store";

/**
 * VT-3 over A2A (JSON-RPC binding). Another agent sends a message; VT-3 replies
 * with a message answered from Vrushank's knowledge base. Supports A2A 1.0
 * (SendMessage) and 0.3 (message/send). No tasks: every answer is immediate.
 */
const MAX_BYTES = 16_384;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...PUBLIC_CORS } });
const fail = (id: unknown, code: number, message: string, status = 200) => json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, status);

type Part = { text?: unknown; kind?: unknown };

function questionFrom(params: unknown): { text: string; contextId?: string } | null {
  const m = (params as { message?: { parts?: Part[]; contextId?: unknown } })?.message;
  if (!m || !Array.isArray(m.parts)) return null;
  const text = m.parts
    .map((p) => (typeof p?.text === "string" ? p.text : ""))
    .join(" ")
    .trim();
  return text ? { text, contextId: typeof m.contextId === "string" ? m.contextId.slice(0, 100) : undefined } : null;
}

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return fail(null, -32600, "Request too large", 413);
  if (!(await underLimit(req.headers, "agent", Number(process.env.VT3_AGENT_LIMIT) || 60, 60))) return fail(null, -32000, "Rate limited: try again in a minute", 429);
  const raw = await req.text();
  if (raw.length > MAX_BYTES) return fail(null, -32600, "Request too large", 413);
  let msg: { jsonrpc?: string; id?: unknown; method?: unknown; params?: unknown };
  try {
    msg = JSON.parse(raw);
  } catch {
    return fail(null, -32700, "Parse error", 400);
  }
  if (!msg || Array.isArray(msg) || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return fail(msg?.id, -32600, "Invalid request", 400);

  const v1 = msg.method === "SendMessage";
  const v03 = msg.method === "message/send";
  if (!v1 && !v03) return fail(msg.id, -32601, `Method not supported: ${msg.method}. This agent answers SendMessage only; it creates no tasks.`);

  const q = questionFrom(msg.params);
  if (!q) return fail(msg.id, -32602, "Send a message with at least one text part.");

  void increment([["agent:a2a", 1]]).catch(() => {});
  const a = answer(q.text, originOf(req));
  const body = a.links.length ? `${a.text}\n\n${a.links.map((l) => `${l.label}: ${l.url}`).join("\n")}` : a.text;
  const messageId = randomUUID();

  if (v1) {
    return json({
      jsonrpc: "2.0",
      id: msg.id,
      result: { message: { messageId, ...(q.contextId ? { contextId: q.contextId } : {}), role: "ROLE_AGENT", parts: [{ text: body }, { data: { answer: a.text, links: a.links, onFile: a.known } }] } },
    });
  }
  return json({
    jsonrpc: "2.0",
    id: msg.id,
    result: { kind: "message", messageId, ...(q.contextId ? { contextId: q.contextId } : {}), role: "agent", parts: [{ kind: "text", text: body }] },
  });
}

export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS", ...PUBLIC_CORS } });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_CORS });
}
