import type { View } from "@/lib/view";

const LINKS = [
  ["Projects", "#projects"],
  ["Experience", "#experience"],
  ["Skills", "#skills"],
  ["Contact", "#contact"],
] as const;

export function Nav({ agent }: { agent: View["agent"] }) {
  return (
    <nav aria-label="Primary" className="sticky top-0 z-30 border-b-[1.5px] border-ink bg-vellum/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5 md:px-8">
        <a href="#top" className="w-expanded mr-auto font-bold tracking-tight">
          {agent.name}
        </a>
        <ul className="hidden items-center gap-6 text-[0.95rem] md:flex">
          {LINKS.map(([label, href]) => (
            <li key={href}>
              <a className="link" href={href}>
                {label}
              </a>
            </li>
          ))}
        </ul>
        <a className="btn btn-solid !min-h-9 !py-1 text-sm" href={agent.contact.resume} download>
          Download CV
        </a>
      </div>
    </nav>
  );
}
