import { buildView } from "@/lib/view";
import { AGENT_VERSION, PUBLIC_CORS } from "@/lib/agent/core";

/** A2A Agent Card (spec 1.0): how other agents discover VT-3 and what it can do. */
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export function GET() {
  const { agent } = buildView();
  const card = {
    name: "VT-3",
    description: `The personal agent of ${agent.name}, ${agent.role}. Answers questions about his skills, projects, internships, research and availability from his own knowledge base, and says so when something isn't on file.`,
    supportedInterfaces: [{ url: `${site}/a2a`, protocolBinding: "JSONRPC", protocolVersion: "1.0" }],
    provider: { organization: agent.name, url: site },
    version: AGENT_VERSION,
    documentationUrl: `${site}/llms.txt`,
    capabilities: { streaming: false, pushNotifications: false },
    defaultInputModes: ["text/plain"],
    defaultOutputModes: ["text/plain", "application/json"],
    skills: [
      {
        id: "ask-about-vrushank",
        name: "Answer questions about Vrushank",
        description: "Skills (with the project that proves each), projects, internships, research results, graduation date, location and work rights, availability.",
        tags: ["portfolio", "recruiting", "candidate", "skills"],
        examples: ["Does he know LangGraph?", "When does he graduate?", "Can he work in the UAE?", "What did he do at TechnoCIT?"],
      },
      {
        id: "screening-facts",
        name: "Screening facts",
        description: "Graduation, location, work rights and availability in one answer.",
        tags: ["recruiting", "availability"],
        examples: ["Is he available for a Summer 2027 internship?"],
      },
    ],
  };
  return new Response(JSON.stringify(card, null, 2), {
    headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600", ...PUBLIC_CORS },
  });
}
