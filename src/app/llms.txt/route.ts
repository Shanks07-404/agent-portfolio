import { buildView, CATEGORY_NAMES, KIND_NAMES } from "@/lib/view";
import { PUBLIC_CORS } from "@/lib/agent/core";

/**
 * llms.txt (llmstxt.org): a plain-markdown briefing for AI tools that read
 * this site. Generated from the same knowledge base as every page.
 */
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export function GET() {
  const v = buildView();
  const { agent } = v;
  const lines: string[] = [];
  lines.push(`# ${agent.name}`, "");
  lines.push(`> ${agent.role}. ${agent.education.degree}, ${agent.education.school}, graduating ${agent.education.graduation}. Based in ${agent.location}. ${agent.workRights}. ${agent.availability}.`, "");
  lines.push(...agent.systemPrompt, "");
  lines.push(
    "Facts below come from his own knowledge base; if something isn't listed here, it isn't claimed. For live answers, use the MCP server or the A2A agent below.",
    "",
  );

  lines.push("## Highlights", "");
  for (const h of agent.highlights) lines.push(`- ${h.stat} ${h.label}`);
  lines.push("");

  lines.push("## Experience", "");
  for (const e of v.experience) lines.push(`- ${e.role}, ${e.org} (${e.period}${e.mode ? `, ${e.mode}` : ""}): ${e.bullets[0]}`);
  lines.push("");

  lines.push("## Projects", "");
  for (const p of v.projects) {
    const meta = [KIND_NAMES[p.kind], p.org, p.period, p.award].filter(Boolean).join(", ");
    lines.push(`- [${p.title}](${site}/projects#project-${p.id}) (${meta}): ${p.summary.recruiter} Result: ${p.trace.result}`);
  }
  lines.push("");

  lines.push("## Skills", "");
  for (const [cat, tools] of v.toolsByCategory) lines.push(`- ${CATEGORY_NAMES[cat]}: ${tools.map((t) => t.name).join(", ")}`);
  if (agent.alsoOnCV.length) lines.push(`- Also on his CV: ${agent.alsoOnCV.join(", ")}`);
  lines.push("");

  lines.push("## Ask his agent", "");
  lines.push(`- [MCP server](${site}/mcp): Streamable HTTP, read-only tools ask_about_vrushank, get_profile, list_projects, get_project`);
  lines.push(`- [A2A agent card](${site}/.well-known/agent-card.json): JSON-RPC SendMessage at ${site}/a2a`);
  lines.push("");

  lines.push("## Pages", "");
  for (const [path, label] of [["/", "The loft (3D home page; ask VT-3 on the monitor)"], ["/quick", "Quick view: experience, research, projects and skills on one page"]])
    lines.push(`- [${label}](${site}${path})`);
  lines.push("");

  lines.push("## Contact", "");
  lines.push(`- Email: ${agent.contact.email}`, `- GitHub: ${agent.contact.github}`);
  if (agent.contact.linkedin) lines.push(`- LinkedIn: ${agent.contact.linkedin}`);
  lines.push(`- CV: ${site}${agent.contact.resume}`, "");

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=3600", ...PUBLIC_CORS },
  });
}
