"use client";

import type { Event } from "./events";

/**
 * Sends anonymous counters to Vrushank's dashboard. Skipped entirely when the
 * visitor asks not to be tracked (Do Not Track / Global Privacy Control) and
 * for automated browsers, so bots don't pollute the numbers.
 */
function allowed() {
  try {
    const n = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (n.doNotTrack === "1" || n.globalPrivacyControl) return false;
    if (n.webdriver && localStorage.getItem("vt3_analytics_test") !== "1") return false;
    return true;
  } catch {
    return false;
  }
}

/** Once-per-visit guard for counts like "opened Research". */
export function oncePerVisit(k: string) {
  try {
    const seen = JSON.parse(sessionStorage.getItem("vt3_sent") || "[]") as string[];
    if (seen.includes(k)) return false;
    sessionStorage.setItem("vt3_sent", JSON.stringify([...seen, k]));
    return true;
  } catch {
    return false;
  }
}

export function track(e: Event) {
  if (!allowed()) return;
  const body = JSON.stringify(e);
  try {
    if (navigator.sendBeacon?.("/api/t", new Blob([body], { type: "text/plain" }))) return;
  } catch {}
  void fetch("/api/t", { method: "POST", body, keepalive: true }).catch(() => {});
}
