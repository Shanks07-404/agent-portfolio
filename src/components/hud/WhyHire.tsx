import Link from "next/link";
import type { View } from "@/lib/view";

/** The three facts a recruiter should leave with, each backed by a project. */
export function WhyHire({ view }: { view: View }) {
  const items = view.agent.highlights.filter((h) => view.projectById.has(h.project));
  return (
    <section className="holo-panel p-5" aria-label="Why hire Vrushank" data-why-hire>
      <p className="hud-label">Why hire Vrushank</p>
      <ul className="mt-3 space-y-3">
        {items.map((h) => {
          const p = view.projectById.get(h.project)!;
          return (
            <li key={h.project}>
              <Link href={`/projects#project-${p.id}`} data-c={p.kind} className="group grid grid-cols-[3.25rem_1fr] items-baseline gap-3">
                <span className="hud num glow text-[1.7rem] font-semibold leading-none" style={{ color: "var(--c)" }}>
                  {h.stat}
                </span>
                <span className="text-[0.9rem] leading-snug text-holo-strong group-hover:underline group-hover:decoration-holo-line group-hover:underline-offset-[3px]">
                  {h.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
