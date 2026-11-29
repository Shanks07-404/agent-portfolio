import Link from "next/link";
import type { View } from "@/lib/view";

export function Nav({ agent }: { agent: View["agent"] }) {
  return (
    <nav aria-label="Primary" className="sticky top-0 z-30 border-b-[1.5px] border-ink bg-vellum/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5 md:px-8">
        <Link href="/" className="mr-auto flex items-baseline gap-2">
          <span className="w-expanded font-bold tracking-tight">VT-3</span>
          <span className="hidden text-[0.95rem] text-ink-soft sm:inline">for {agent.name}</span>
        </Link>
        <ul className="hidden items-center gap-6 text-[0.95rem] md:flex">
          <li>
            <Link className="link" href="/brief">
              Briefing
            </Link>
          </li>
          <li>
            <Link className="link" href="/brief#projects">
              Projects
            </Link>
          </li>
          <li>
            <Link className="link" href="/brief#contact">
              Contact
            </Link>
          </li>
        </ul>
        <a className="btn btn-solid !min-h-9 !py-1 text-sm" href={agent.contact.resume} download>
          Download CV
        </a>
      </div>
    </nav>
  );
}
