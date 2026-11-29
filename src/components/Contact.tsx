import type { View } from "@/lib/view";

/** Deployment endpoints, closed off by a drawing title block. */
export function Contact({ view }: { view: View }) {
  const { agent } = view;
  const endpoints: [string, string, string][] = [
    ["Email", `mailto:${agent.contact.email}`, agent.contact.email],
    ["CV (PDF)", agent.contact.resume, "Download"],
    ["GitHub", agent.contact.github, agent.contact.github.replace("https://", "")],
  ];
  if (agent.contact.linkedin) endpoints.push(["LinkedIn", agent.contact.linkedin, agent.contact.linkedin.replace("https://www.", "")]);

  return (
    <div className="grid gap-10 xl:grid-cols-[1fr_auto]">
      <div>
        <p className="w-semi max-w-[40ch] text-2xl font-semibold leading-snug">{agent.availability}. The fastest way to reach me is email.</p>
        <table className="spec mt-6 max-w-xl">
          <tbody>
            {endpoints.map(([k, href, label]) => (
              <tr key={k}>
                <th scope="row" className="w-32 font-semibold">{k}</th>
                <td>
                  <a
                    className="link break-all"
                    href={href}
                    {...(k.startsWith("CV") ? { download: true, "data-track": "cv" } : k === "Email" ? { "data-track": "email" } : {})}
                  >
                    {label}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <table className="sheet-frame w-condensed h-fit self-end text-[0.85rem] [&_td]:border [&_td]:border-ink [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-ink [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:font-semibold">
        <caption className="sr-only">Drawing title block</caption>
        <tbody>
          <tr>
            <th scope="row">Title</th>
            <td colSpan={3} className="w-semi text-base font-bold">{agent.name}, agent datasheet</td>
          </tr>
          <tr>
            <th scope="row">Part</th>
            <td>VT-3</td>
            <th scope="row">Rev</th>
            <td className="num">{agent.version}</td>
          </tr>
          <tr>
            <th scope="row">Drawn by</th>
            <td>{agent.name}</td>
            <th scope="row">Sheet</th>
            <td className="num">1 of 1</td>
          </tr>
          <tr>
            <th scope="row">Location</th>
            <td colSpan={3}>{agent.location}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
