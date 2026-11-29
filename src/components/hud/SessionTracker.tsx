"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { MODULE_WORDS, seenModules, sessions, TRACKED_MODULES, type TrackedModule } from "@/lib/vt3/session";
import { assistant } from "./assistant";
import { oncePerVisit, track } from "@/lib/analytics/client";

const NUDGE_AFTER_MS = 75_000;

/**
 * The self-learning loop's sensor: times every module the visitor opens,
 * notes which execution traces they expand, and nudges once toward
 * whatever they haven't seen yet.
 */
export function SessionTracker() {
  const path = usePathname();

  // One anonymous "visit" count per tab session, with a coarse source.
  useEffect(() => {
    if (!oncePerVisit("visit")) return;
    let src: "direct" | "linkedin" | "github" | "google" | "company" | "other" = "direct";
    if (location.pathname.startsWith("/for/")) src = "company";
    else
      try {
        const h = new URL(document.referrer).hostname;
        if (h && h !== location.hostname) src = /linkedin|lnkd/.test(h) ? "linkedin" : /github/.test(h) ? "github" : /google/.test(h) ? "google" : "other";
      } catch {}
    track({ t: "visit", src, dev: matchMedia("(pointer: coarse)").matches ? "touch" : "desktop" });
  }, []);

  // Module dwell time, flushed on leave, on tab hide, and every few seconds.
  useEffect(() => {
    const mod = TRACKED_MODULES.find((m) => path === `/${m}`) as TrackedModule | undefined;
    sessions.begin();
    if (!mod) return;
    if (oncePerVisit(`open:${mod}`)) track({ t: "open", m: mod });
    let since = Date.now();
    let total = 0;
    const flush = () => {
      if (document.visibilityState === "hidden") return;
      const d = Date.now() - since;
      sessions.addModuleTime(mod, d);
      total += d;
      since = Date.now();
    };
    const send = () => {
      if (total > 500) track({ t: "dwell", m: mod, ms: Math.min(Math.round(total), 30 * 60 * 1000) });
      total = 0;
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        const d = Date.now() - since;
        sessions.addModuleTime(mod, d);
        total += d;
        send();
      } else since = Date.now();
    };
    const id = window.setInterval(flush, 5000);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      flush();
      send();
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
      if (id && d.open && e.isTrusted) {
        sessions.trace(id);
        if (oncePerVisit(`trace:${id}`)) track({ t: "trace", id });
      }
    };
    // CV downloads and email clicks, wherever they happen.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>("[data-track]");
      const k = a?.dataset.track;
      if (k === "cv" || k === "email") track({ t: k });
    };
    document.addEventListener("toggle", onToggle, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("toggle", onToggle, true);
      document.removeEventListener("click", onClick, true);
    };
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
