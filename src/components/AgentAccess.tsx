import Link from "next/link";

/** For engineers: VT-3 is reachable by other AI tools, not just this page. */
export function AgentAccess() {
  return (
    <section className="mt-12 border-t border-holo-line pt-6" data-agent-access>
      <h3 className="hud-label mb-3">Ask with your own AI</h3>
      <p className="max-w-[65ch] text-[0.98rem]">
        VT-3 also answers other AI tools, from the same knowledge base and with the same rule: nothing that isn&apos;t on file.
      </p>
      <dl className="mt-4 grid gap-x-6 gap-y-2 text-[0.95rem] sm:grid-cols-[9rem_1fr]">
        <dt className="text-holo-dim">MCP server</dt>
        <dd>
          <code className="text-holo">/mcp</code> <span className="text-holo-dim">(Streamable HTTP: add it to Claude, ChatGPT or Cursor as a remote MCP server)</span>
        </dd>
        <dt className="text-holo-dim">A2A agent</dt>
        <dd>
          <Link className="link" href="/.well-known/agent-card.json" prefetch={false}>
            Agent card
          </Link>{" "}
          <span className="text-holo-dim">(A2A 1.0, JSON-RPC)</span>
        </dd>
        <dt className="text-holo-dim">For crawlers</dt>
        <dd>
          <Link className="link" href="/llms.txt" prefetch={false}>
            llms.txt
          </Link>
        </dd>
      </dl>
    </section>
  );
}
