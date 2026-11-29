import type { ReactNode } from "react";

/** A drawing region: plain name for people, agent name in drafting hand beside it. */
export function Section({
  id,
  title,
  agentLabel,
  intro,
  children,
}: {
  id: string;
  title: string;
  agentLabel: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t-[1.5px] border-ink py-14 md:py-20">
      <div className="grid gap-8 lg:grid-cols-12">
        <header className="lg:col-span-3">
          <div className="lg:sticky lg:top-24">
            <h2 id={`${id}-title`} className="section-title">
              {title}
            </h2>
            <p className="agent-label mt-1" aria-label={`Agent name: ${agentLabel}`}>
              {agentLabel}
            </p>
            {intro ? <p className="mt-4 max-w-xs text-[0.95rem] text-ink-soft">{intro}</p> : null}
          </div>
        </header>
        <div className="min-w-0 lg:col-span-9">{children}</div>
      </div>
    </section>
  );
}
