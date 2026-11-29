"use client";

import { useState } from "react";
import type { Project } from "@/lib/knowledge";

type K = { kind: Project["kind"]; label: string; n: number };

/** Legend that doubles as a filter: Industry / Research / Personal / Hackathon. */
export function KindFilter({ counts }: { counts: K[] }) {
  const [on, setOn] = useState<Project["kind"] | null>(null);
  const pick = (k: Project["kind"] | null) => {
    setOn(k);
    const grid = document.querySelector<HTMLElement>("[data-missions]");
    if (grid) {
      if (k) grid.dataset.filter = k;
      else delete grid.dataset.filter;
    }
  };
  const total = counts.reduce((a, k) => a + k.n, 0);
  return (
    <div role="group" aria-label="Filter projects by type" className="mb-6 flex flex-wrap items-center gap-2" data-kind-filter>
      <button type="button" aria-pressed={on === null} onClick={() => pick(null)} className="chip !text-[0.8rem] before:!hidden aria-pressed:!bg-[color-mix(in_oklab,var(--holo)_22%,transparent)]" data-c="all">
        All <span className="num opacity-70">{total}</span>
      </button>
      {counts.map((k) => (
        <button
          key={k.kind}
          type="button"
          aria-pressed={on === k.kind}
          onClick={() => pick(on === k.kind ? null : k.kind)}
          data-c={k.kind}
          className="chip !text-[0.8rem] aria-pressed:!bg-[color-mix(in_oklab,var(--c)_28%,transparent)]"
        >
          {k.label} <span className="num opacity-70">{k.n}</span>
        </button>
      ))}
    </div>
  );
}
