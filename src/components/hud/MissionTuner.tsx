"use client";

import { useEffect } from "react";
import type { Role } from "@/lib/knowledge";
import { asPersona } from "@/lib/vt3/personas";
import { profileStore, useProfile } from "@/lib/vt3/profile";
import { sessions } from "@/lib/vt3/session";
import { companyStore, roleStore } from "@/lib/vt3/company";
import { oncePerVisit, track } from "@/lib/analytics/client";

/**
 * Client half of the mission list: adopts a persona from a tailored link,
 * opens execution traces for engineers, and learns from what holds attention.
 */
export function MissionTuner({ tags }: { tags: Record<string, Partial<Record<Role, number>>> }) {
  const profile = useProfile();
  const { persona } = profile;

  useEffect(() => {
    const fromUrl = asPersona(new URLSearchParams(location.search).get("as"));
    if (fromUrl && profileStore.get().persona !== fromUrl) profileStore.setPersona(fromUrl);
  }, []);

  // A stated hiring role reorders missions by fit for that role.
  useEffect(() => {
    const role = roleStore.get();
    if (!role || companyStore.get()) return;
    const ranked = Object.entries(tags).sort((a, b) => (b[1][role] ?? 0) - (a[1][role] ?? 0));
    ranked.forEach(([id], i) => {
      const el = document.querySelector<HTMLElement>(`[data-project="${id}"]`);
      if (el) el.style.order = String(-50 + i);
    });
  }, [profile, tags]);

  // Tailored link: pin the company's missions to the top, with a note.
  useEffect(() => {
    const c = companyStore.get();
    if (!c) return;
    c.pin.forEach((id, i) => {
      const el = document.querySelector<HTMLElement>(`[data-project="${id}"]`);
      if (!el) return;
      el.style.order = String(-100 + i);
      el.dataset.pinned = c.slug;
      const note = el.querySelector<HTMLElement>("[data-pin-note]");
      if (note) {
        note.textContent = `Pinned for ${c.company}, ${c.roleTitle}`;
        note.hidden = false;
      }
    });
  }, []);

  useEffect(() => {
    document.querySelectorAll<HTMLDetailsElement>("[data-missions] details").forEach((d) => {
      d.open = persona === "engineer";
    });
  }, [persona]);

  useEffect(() => {
    const timers = new Map<Element, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.project!;
          if (e.isIntersecting) timers.set(
              e.target,
              window.setTimeout(() => {
                profileStore.noteView(id, tags[id] ?? {});
                sessions.mission(id);
                if (oncePerVisit(`mission:${id}`)) track({ t: "mission", id });
              }, 2500),
            );
          else window.clearTimeout(timers.get(e.target));
        }
      },
      { threshold: 0.5 },
    );
    document.querySelectorAll("[data-project]").forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [tags]);

  return null;
}
