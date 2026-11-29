import Link from "next/link";
import type { ReactNode } from "react";

/** A holographic window opened from the core. */
export function Panel({ code, title, agent, children }: { code: string; title: string; agent: string; children: ReactNode }) {
  return (
    <article data-panel className="panel-in holo-panel relative z-10 mt-6 w-full lg:absolute lg:inset-x-2 lg:inset-y-2 lg:mt-0 lg:flex lg:flex-col">
      <header className="flex items-center gap-4 border-b border-holo-line px-5 py-3">
        <span className="hud-label">{code}</span>
        <h2 className="hud glow text-xl font-semibold uppercase tracking-[0.12em] text-holo-strong">{title}</h2>
        <span className="hud-label hidden sm:inline">/ {agent}</span>
        <Link href="/" className="hud ml-auto text-[0.75rem] uppercase tracking-[0.16em] text-holo hover:text-amber" aria-label={`Close ${title}`}>
          Close ✕
        </Link>
      </header>
      <div className="p-5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto md:p-6">{children}</div>
    </article>
  );
}
