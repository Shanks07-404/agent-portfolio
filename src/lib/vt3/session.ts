"use client";

import { useSyncExternalStore } from "react";

/**
 * VT-3's memory of what each visitor actually did, session by session.
 * Stored only in the visitor's browser. Nothing is sent anywhere.
 */
export const TRACKED_MODULES = ["projects", "experience", "skills", "research", "contact"] as const;
export type TrackedModule = (typeof TRACKED_MODULES)[number];

export type SessionRec = {
  id: string;
  start: number;
  last: number;
  /** milliseconds spent with each module open */
  modules: Partial<Record<TrackedModule, number>>;
  /** missions that held attention */
  missions: string[];
  /** execution traces the visitor opened */
  traces: string[];
  commands: number;
};

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;
const strs = (v: unknown) => Array.isArray(v) && v.length <= 200 && v.every((x) => typeof x === "string" && x.length <= 60);

function validRec(r: unknown): boolean {
  if (!r || typeof r !== "object") return false;
  const o = r as Record<string, unknown>;
  if (typeof o.id !== "string" || !num(o.start) || !num(o.last) || !num(o.commands)) return false;
  if (!strs(o.missions) || !strs(o.traces)) return false;
  if (!o.modules || typeof o.modules !== "object" || Array.isArray(o.modules)) return false;
  return Object.entries(o.modules).every(([k, v]) => (TRACKED_MODULES as readonly string[]).includes(k) && num(v));
}

const KEY = "vt3_sessions";
const ACTIVE = "vt3_session_id";
const GAP = 30 * 60 * 1000;
const KEEP = 10;
/** a module counts as "seen" after this long */
export const SEEN_MS = 4000;

let cache: SessionRec[] | null = null;
const listeners = new Set<() => void>();

function load(): SessionRec[] {
  if (cache) return cache;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
    // Drop anything that isn't a well-formed record (stale format, hand-edited storage).
    cache = Array.isArray(raw) ? (raw.filter(validRec) as SessionRec[]).slice(-KEEP) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function save(list: SessionRec[]) {
  cache = list.slice(-KEEP);
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {}
  listeners.forEach((l) => l());
}

function currentId(): string {
  try {
    const list = load();
    const id = sessionStorage.getItem(ACTIVE);
    const rec = list.find((s) => s.id === id);
    if (id && rec && Date.now() - rec.last < GAP) return id;
    const fresh = `s${Date.now().toString(36)}`;
    sessionStorage.setItem(ACTIVE, fresh);
    save([...list, { id: fresh, start: Date.now(), last: Date.now(), modules: {}, missions: [], traces: [], commands: 0 }]);
    return fresh;
  } catch {
    return "s0";
  }
}

function update(fn: (s: SessionRec) => SessionRec) {
  const id = currentId();
  save(load().map((s) => (s.id === id ? { ...fn(s), last: Date.now() } : s)));
}

export const sessions = {
  all: load,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  /** Start (or resume) this visit; returns the previous visit, if any. */
  begin(): SessionRec | null {
    const id = currentId();
    const list = load();
    const prev = list.filter((s) => s.id !== id).at(-1);
    return prev ?? null;
  },
  current(): SessionRec | undefined {
    const id = currentId();
    return load().find((s) => s.id === id);
  },
  addModuleTime(m: TrackedModule, ms: number) {
    if (ms < 250) return;
    update((s) => ({ ...s, modules: { ...s.modules, [m]: (s.modules[m] ?? 0) + ms } }));
  },
  mission(id: string) {
    update((s) => (s.missions.includes(id) ? s : { ...s, missions: [...s.missions, id] }));
  },
  trace(id: string) {
    update((s) => (s.traces.includes(id) ? s : { ...s, traces: [...s.traces, id] }));
  },
  command() {
    update((s) => ({ ...s, commands: s.commands + 1 }));
  },
  forget() {
    try {
      localStorage.removeItem(KEY);
      sessionStorage.removeItem(ACTIVE);
    } catch {}
    cache = [];
    listeners.forEach((l) => l());
  },
};

const EMPTY: SessionRec[] = [];
export function useSessions(): SessionRec[] {
  return useSyncExternalStore(sessions.subscribe, sessions.all, () => EMPTY);
}

/* ---------- what VT-3 concludes from it ---------- */

export function seenModules(list: SessionRec[]): TrackedModule[] {
  const total: Partial<Record<TrackedModule, number>> = {};
  for (const s of list) for (const [m, ms] of Object.entries(s.modules)) total[m as TrackedModule] = (total[m as TrackedModule] ?? 0) + (ms ?? 0);
  return TRACKED_MODULES.filter((m) => (total[m] ?? 0) >= SEEN_MS);
}

export function studiedMissions(list: SessionRec[]): string[] {
  return [...new Set(list.flatMap((s) => s.missions))];
}

/** Share of the portfolio this visitor has actually looked at, 0..100. */
export function coverage(list: SessionRec[], totalMissions: number): number {
  const m = seenModules(list).length / TRACKED_MODULES.length;
  const p = totalMissions ? Math.min(1, studiedMissions(list).length / totalMissions) : 0;
  return Math.round((m * 0.5 + p * 0.5) * 100);
}

export const MODULE_WORDS: Record<TrackedModule, string> = {
  projects: "Projects",
  experience: "Experience",
  skills: "Skills",
  research: "Research",
  contact: "Contact",
};

function minutes(ms: number) {
  const m = Math.round(ms / 60000);
  return m < 1 ? "under a minute" : m === 1 ? "1 minute" : `${m} minutes`;
}

function ago(t: number) {
  const h = (Date.now() - t) / 3600000;
  if (h < 1) return "earlier today";
  if (h < 24) return `${Math.round(h)} hours ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

/** VT-3's one-breath recap of a past visit. */
export function recap(prev: SessionRec, all: SessionRec[]): string {
  const dur = prev.last - prev.start;
  const seen = seenModules([prev]);
  const unseen = TRACKED_MODULES.filter((m) => !seenModules(all).includes(m));
  const parts = [`Last visit was ${ago(prev.last)}, ${minutes(dur)}`];
  if (prev.missions.length) parts.push(`you studied ${prev.missions.length} mission${prev.missions.length > 1 ? "s" : ""}`);
  if (seen.length) parts.push(`mostly in ${seen.map((m) => MODULE_WORDS[m]).slice(0, 2).join(" and ")}`);
  let line = parts.join("; ") + ".";
  if (unseen.length) line += ` You haven't opened ${MODULE_WORDS[unseen[0]]} yet. Want to start there?`;
  return line;
}

/** Answer to "what have I seen?" */
export function report(all: SessionRec[], totalMissions: number): string {
  const cur = all.at(-1);
  const seen = seenModules(all);
  const unseen = TRACKED_MODULES.filter((m) => !seen.includes(m));
  const studied = studiedMissions(all).length;
  const time = cur ? minutes(cur.last - cur.start) : "under a minute";
  let line = `This visit: ${time}. Across ${all.length} visit${all.length > 1 ? "s" : ""} you've seen ${seen.length} of 5 modules and studied ${studied} of ${totalMissions} missions, about ${coverage(all, totalMissions)}% of the portfolio.`;
  if (unseen.length) line += ` Still unseen: ${unseen.map((m) => MODULE_WORDS[m]).join(", ")}.`;
  return line;
}
