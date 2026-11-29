"use client";

import { useSyncExternalStore } from "react";
import type { Role } from "@/lib/knowledge";
import { asPersona, PERSONA_CONFIG, PERSONA_COOKIE, type Persona } from "./personas";
import { track } from "@/lib/analytics/client";

/**
 * What VT-3 has learned about this visitor. Lives only in this browser
 * (localStorage + one first-party cookie so the server can render the right
 * briefing). Never sent anywhere else.
 */
export type Profile = {
  persona: Persona | null;
  interests: Record<Role, number>;
  viewed: string[];
  visits: number;
  lastSeen: number;
};

const KEY = "vt3_profile";
const EMPTY: Profile = { persona: null, interests: { ml: 0, agents: 0, backend: 0, research: 0 }, viewed: [], visits: 0, lastSeen: 0 };

let cache: Profile | null = null;
const listeners = new Set<() => void>();

function read(): Profile {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    const p = (raw ? JSON.parse(raw) : {}) as Record<string, unknown>;
    const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
    const ints = (p?.interests && typeof p.interests === "object" ? p.interests : {}) as Record<string, unknown>;
    // Rebuild field by field: stored data may be stale or edited by hand.
    cache = {
      persona: asPersona(p?.persona),
      interests: { ml: n(ints.ml), agents: n(ints.agents), backend: n(ints.backend), research: n(ints.research) },
      viewed: Array.isArray(p?.viewed) ? p.viewed.filter((x): x is string => typeof x === "string" && x.length <= 60).slice(-200) : [],
      visits: n(p?.visits),
      lastSeen: n(p?.lastSeen),
    };
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: Profile) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    document.cookie = next.persona
      ? `${PERSONA_COOKIE}=${next.persona}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`
      : `${PERSONA_COOKIE}=; path=/; max-age=0`;
  } catch {}
  listeners.forEach((l) => l());
}

export const profileStore = {
  get: read,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  setPersona(p: Persona | null) {
    const cur = read();
    const interests = { ...cur.interests };
    if (p) for (const [r, w] of Object.entries(PERSONA_CONFIG[p].seed)) interests[r as Role] = Math.max(interests[r as Role], w);
    write({ ...cur, persona: p, interests });
    if (p && cur.persona !== p) track({ t: "persona", p });
    // CSS tunes the page from this attribute (set before paint on load).
    if (p && !document.documentElement.dataset.plain) document.documentElement.dataset.persona = p;
    else delete document.documentElement.dataset.persona;
  },
  /** A project held the visitor's attention: nudge interests toward its roles. */
  noteView(projectId: string, tags: Partial<Record<Role, number>>) {
    const cur = read();
    const interests = { ...cur.interests };
    for (const [r, w] of Object.entries(tags)) interests[r as Role] = Math.min(1, interests[r as Role] * 0.9 + (w ?? 0) * 0.25);
    const viewed = cur.viewed.includes(projectId) ? cur.viewed : [...cur.viewed, projectId];
    write({ ...cur, interests, viewed });
  },
  /** Called once per page load from the encounter. Returns the profile as it was before this visit. */
  checkIn(): Profile {
    const before = read();
    const fresh = Date.now() - before.lastSeen > 30 * 60 * 1000;
    write({ ...before, visits: before.visits + (fresh ? 1 : 0), lastSeen: Date.now() });
    return before;
  },
  forget() {
    write({ ...EMPTY });
    delete document.documentElement.dataset.persona;
  },
};

export function useProfile(): Profile {
  return useSyncExternalStore(profileStore.subscribe, profileStore.get, () => EMPTY);
}

export function topInterests(p: Profile, n = 2): Role[] {
  return (Object.entries(p.interests) as [Role, number][])
    .filter(([, w]) => w > 0.15)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([r]) => r);
}

export const ROLE_WORDS: Record<Role, string> = {
  ml: "machine learning",
  agents: "agent systems",
  backend: "backend",
  research: "research",
};
