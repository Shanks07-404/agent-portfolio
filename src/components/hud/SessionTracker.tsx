"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { MODULE_WORDS, seenModules, sessions, TRACKED_MODULES, type TrackedModule } from "@/lib/vt3/session";
import { assistant } from "./assistant";

const NUDGE_AFTER_MS = 75_000;

/**
 * The self-learning loop's sensor: times every module the visitor opens,
 * notes which execution traces they expand, and nudges once toward
 * whatever they haven't seen yet.
 */
export function SessionTracker() {
  const path = usePathname();

  // Module dwell time, flushed on leave, on tab hide, and every few seconds.
  useEffect(() => {
    const mod = TRACKED_MODULES.find((m) => path === `/${m}`) as TrackedModule | undefined;
    sessions.begin();
    if (!mod) return;
    let since = Date.now();
    const flush = () => {
      if (document.visibilityState === "hidden") return;
      sessions.addModuleTime(mod, Date.now() - since);
      since = Date.now();
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        sessions.addModuleTime(mod, Date.now() - since);
      } else since = Date.now();
    };
    const id = window.setInterval(flush, 5000);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      flush();
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, [path]);

  // Execution traces opened.
  useEffect(() => {
    const onToggle = (e: Event) => {
      const d = e.target as HTMLDetailsElement;
      const id = d.closest<HTMLElement>("[data-project]")?.dataset.project;
      if (id && d.open && e.isTrusted) sessions.trace(id);
    };
    document.addEventListener("toggle", onToggle, true);
    return () => document.removeEventListener("toggle", onToggle, true);
  }, []);

  // One nudge per visit toward the first unseen module.
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        if (sessionStorage.getItem("vt3_nudged")) return;
        const unseen = TRACKED_MODULES.filter((m) => !seenModules(sessions.all()).includes(m));
        if (!unseen.length || assistant.get().speaking) return;
        sessionStorage.setItem("vt3_nudged", "1");
        const m = unseen[0];
        assistant.say(`Noticed you haven't opened ${MODULE_WORDS[m]} yet. Say "${MODULE_WORDS[m].toLowerCase()}" or click it on the ring.`);
      } catch {}
    }, NUDGE_AFTER_MS);
    return () => window.clearTimeout(t);
  }, []);

  return null;
}
