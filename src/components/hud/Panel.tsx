import Link from "next/link";
import type { ReactNode } from "react";
import { MODULES } from "./modules";

/**
 * A module as a full page. The side panels step away, the core becomes a
 * faint backdrop with its matrix spread behind the content, and the module
 * owns the screen. Tabs switch modules without going back to the core.
 */
export function Panel({ code, title, agent, children }: { code: string; title: string; agent: string; children: ReactNode }) {
  return (
    <article data-panel className="panel-in relative z-10 mx-auto w-full max-w-6xl">
      <header className="pb-6 pt-2 md:pt-6">
        <nav aria-label="Modules" className="flex flex-wrap items-center gap-x-1 gap-y-2">
          <Link href="/ask" className="hud mr-3 text-[0.8rem] uppercase tracking-[0.16em] text-holo hover:text-amber" aria-label="Back to VT-3">
            ‹ VT-3
          </Link>
          {MODULES.map((m) => {
            const active = m.label === title;
            return (
              <Link
                key={m.id}
                href={m.href}
                aria-current={active ? "page" : undefined}
                className={`hud border px-3 py-1.5 text-[0.75rem] uppercase tracking-[0.14em] ${
                  active ? "border-amber text-amber" : "border-transparent text-holo-dim hover:border-holo-line hover:text-holo"
                }`}
              >
                {m.label}
              </Link>
            );
          })}
          <Link
            href="/fit"
            aria-current={title === "Fit check" ? "page" : undefined}
            className={`hud border px-3 py-1.5 text-[0.75rem] uppercase tracking-[0.14em] ${
              title === "Fit check" ? "border-amber text-amber" : "border-transparent text-holo-dim hover:border-holo-line hover:text-holo"
            }`}
          >
            Fit check
          </Link>
        </nav>
        <div className="mt-8 flex flex-wrap items-baseline gap-x-5 gap-y-1">
          <span className="hud-label">{code}</span>
          <span className="hud-label">/ {agent}</span>
        </div>
        <h2 className="hud glow mt-2 text-[clamp(2.4rem,6vw,4.5rem)] font-semibold uppercase leading-none tracking-[0.06em] text-holo-strong">{title}</h2>
        <div className="mt-6 h-px w-full bg-gradient-to-r from-holo via-holo-line to-transparent" />
      </header>
      <div className="pb-16">{children}</div>
    </article>
  );
}
