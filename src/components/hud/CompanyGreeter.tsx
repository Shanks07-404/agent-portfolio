"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { Role } from "@/lib/knowledge";
import { profileStore } from "@/lib/vt3/profile";
import { companyStore } from "@/lib/vt3/company";
import { undoStore } from "@/lib/vt3/undo";
import { assistant } from "./assistant";
import { oncePerVisit, track } from "@/lib/analytics/client";

type Props = { slug: string; company: string; roleTitle: string; role: Role; why: string; pin: string[]; pinTitles: string[] };

/** Arriving via a tailored link: VT-3 already knows who is asking. */
export function CompanyGreeter(p: Props) {
  useEffect(() => {
    if (oncePerVisit(`company:${p.slug}`)) track({ t: "company", slug: p.slug });
    if (companyStore.get()?.slug !== p.slug) undoStore.record(`Pinned the ${p.company} briefing`);
    companyStore.set({ slug: p.slug, company: p.company, roleTitle: p.roleTitle, role: p.role, pin: p.pin });
    if (!profileStore.get().persona) profileStore.setPersona("recruiter");
    undoStore.settle();
    profileStore.noteView(`for:${p.slug}`, { [p.role]: 0.9 });
    assistant.say(
      `Hello, ${p.company}. I've prepared a briefing for the ${p.roleTitle} role. ${p.why} Start with ${p.pinTitles[0]}; it's pinned at the top of Projects.`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.slug]);

  return (
    <aside data-company={p.slug} className="holo-panel panel-in relative z-10 mt-6 w-full max-w-md p-5 lg:absolute lg:bottom-4 lg:left-1/2 lg:mt-0 lg:-translate-x-1/2">
      <p className="hud-label text-amber">Briefing prepared for {p.company}</p>
      <p className="hud mt-1 text-lg font-semibold tracking-[0.04em] text-holo-strong">{p.roleTitle}</p>
      <ol className="mt-3 space-y-1 text-[0.95rem]">
        {p.pinTitles.map((t, i) => (
          <li key={t} className="flex gap-3">
            <span className="hud num text-holo-dim">{String(i + 1).padStart(2, "0")}</span>
            <span>{t}</span>
          </li>
        ))}
      </ol>
      <Link href="/projects" className="btn btn-solid mt-4">
        Open the pinned missions
      </Link>
    </aside>
  );
}
