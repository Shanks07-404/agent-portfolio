import { answer, AGENT_VERSION, originOf, profile, project, projectIds, projects, PROJECT_KINDS, PUBLIC_CORS } from "@/lib/agent/core";
import { underLimit } from "@/lib/analytics/limit";
import { increment } from "@/lib/analytics/store";

/**
 * VT-3 as an MCP server (Streamable HTTP, stateless, read-only).
 * Any MCP client (Claude, ChatGPT, Cursor, agents) can add https://<site>/mcp
 * and ask about Vrushank with the same grounded answers as the site.
 */
const SUPPORTED = ["2025-11-25", "2025-06-18", "2025-03-26"];
const MAX_BYTES = 16_384;

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method?: string; params?: Record<string, unknown> };

const TOOLS = [
  {
    name: "ask_about_vrushank",
    title: "Ask about Vrushank",
    description:
      "Answer a question about Vrushank Tipnis (skills, projects, internships, research, graduation, location, availability) from his own knowledge base. Says so when something isn't on file instead of guessing.",
    inputSchema: { type: "object", properties: { question: { type: "string", description: "e.g. 'Does he know RAG?'" } }, required: ["question"], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_profile",
    title: "Profile",
    description: "Who Vrushank is: role, education and graduation date, location and work rights, availability, highlights and contact links.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "list_projects",
    title: "List projects",
    description: "His projects with type, period and a one-paragraph summary. Optionally filter by type.",
    inputSchema: { type: "object", properties: { type: { type: "string", enum: [...PROJECT_KINDS], description: "work = industry" } }, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_project",
    title: "Project details",
    description: "Full details of one project: goal, steps, tools, result and links.",
    inputSchema: { type: "object", properties: { id: { type: "string", enum: projectIds() } }, required: ["id"], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...PUBLIC_CORS } });
const ok = (id: Rpc["id"], result: unknown) => json({ jsonrpc: "2.0", id, result });
const fail = (id: Rpc["id"], code: number, message: string, status = 200) => json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, status);
const text = (id: Rpc["id"], value: unknown, isError = false) =>
  ok(id, { content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }], ...(typeof value === "string" ? {} : { structuredContent: value }), isError });

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return fail(null, -32600, "Request too large", 413);
  if (!(await underLimit(req.headers, "agent", Number(process.env.VT3_AGENT_LIMIT) || 60, 60))) return fail(null, -32000, "Rate limited: try again in a minute", 429);
  const raw = await req.text();
  if (raw.length > MAX_BYTES) return fail(null, -32600, "Request too large", 413);
  let msg: Rpc;
  try {
    msg = JSON.parse(raw);
  } catch {
    return fail(null, -32700, "Parse error", 400);
  }
  if (Array.isArray(msg) || !msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return fail(msg?.id, -32600, "Invalid request", 400);

  // Notifications and responses from the client: acknowledge, nothing to return.
  if (msg.id === undefined || msg.id === null) return new Response(null, { status: 202, headers: PUBLIC_CORS });

  const origin = originOf(req);
  const p = msg.params ?? {};
  switch (msg.method) {
    case "initialize": {
      const asked = typeof p.protocolVersion === "string" ? p.protocolVersion : "";
      void increment([["agent:mcp", 1]]).catch(() => {});
      return ok(msg.id, {
        protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "vt3-vrushank-tipnis", title: "VT-3, Vrushank Tipnis's agent", version: AGENT_VERSION },
        instructions:
          "VT-3 answers questions about Vrushank Tipnis, an ML and agentic AI engineer, from his own knowledge base. Prefer ask_about_vrushank for questions; use get_profile for screening facts. If a tool says something isn't on file, report that rather than guessing.",
      });
    }
    case "ping":
      return ok(msg.id, {});
    case "tools/list":
      return ok(msg.id, { tools: TOOLS });
    case "tools/call": {
      const name = String(p.name ?? "");
      const args = (p.arguments ?? {}) as Record<string, unknown>;
      if (name === "ask_about_vrushank") {
        if (typeof args.question !== "string" || !args.question.trim()) return text(msg.id, "Pass a question, e.g. 'Does he know RAG?'", true);
        return text(msg.id, answer(args.question, origin));
      }
      if (name === "get_profile") return text(msg.id, profile(origin));
      if (name === "list_projects") {
        const kind = typeof args.type === "string" && (PROJECT_KINDS as readonly string[]).includes(args.type) ? args.type : undefined;
        return text(msg.id, { projects: projects(origin, kind) });
      }
      if (name === "get_project") {
        const found = typeof args.id === "string" ? project(args.id, origin) : null;
        return found ? text(msg.id, found) : text(msg.id, `No project with that id. Known ids: ${projectIds().join(", ")}`, true);
      }
      return fail(msg.id, -32602, `Unknown tool: ${name}`);
    }
    default:
      return fail(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

export function GET() {
  // No server-to-client stream: this server only answers requests.
  return new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS", ...PUBLIC_CORS } });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PUBLIC_CORS });
}
