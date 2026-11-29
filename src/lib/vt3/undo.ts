"use client";

import { useSyncExternalStore } from "react";
import type { Persona } from "./personas";
import { asPersona } from "./personas";
import { profileStore } from "./profile";
import { companyStore, roleStore, type CompanyCtx } from "./company";
import type { Role } from "@/lib/knowledge";

/**
 * Undo for what VT-3 changed: who it thinks you are, the role it tuned for,
 * and the company briefing it pinned. Each change records the state before it.
 * Kept for this browser tab only.
 */
type Snap = { persona: Persona | null; role: Role | null; company: CompanyCtx | null };
type Entry = { label: string; before: Snap };

const KEY = "vt3_undo";
const listeners = new Set<() => void>();
let cache: Entry[] | null = null;

function load(): Entry[] {
  if (cache) return cache;
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(KEY) || "[]");
    cache = Array.isArray(raw)
      ? raw
          .filter((e): e is Entry => !!e && typeof e === "object" && typeof (e as Entry).label === "string" && !!(e as Entry).before)
          .map((e) => ({ label: e.label.slice(0, 80), before: { persona: asPersona(e.before.persona), role: e.before.role ?? null, company: e.before.company ?? null } }))
          .slice(-10)
      : [];
  } catch {
    cache = [];
  }
  return cache;
}

function save(list: Entry[]) {
  cache = list.slice(-10);
  try {
    sessionStorage.setItem(KEY, JSON.stringify(cache));
  } catch {}
  listeners.forEach((l) => l());
}

const now = (): Snap => ({ persona: profileStore.get().persona, role: roleStore.get(), company: companyStore.get() });
const same = (a: Snap, b: Snap) => a.persona === b.persona && a.role === b.role && a.company?.slug === b.company?.slug;

export const undoStore = {
  /** Call just before VT-3 changes something. */
  record(label: string) {
    save([...load(), { label, before: now() }]);
  },
  /** Drop the record if nothing actually changed (e.g. the same persona chosen twice). */
  settle() {
    const list = load();
    const last = list.at(-1);
    if (last && same(last.before, now())) save(list.slice(0, -1));
  },
  last: () => load().at(-1)?.label ?? null,
  /** Restore the state before the last change. Returns what was undone. */
  undo(): string | null {
    const list = load();
    const last = list.at(-1);
    if (!last) return null;
    const b = last.before;
    profileStore.setPersona(b.persona);
    if (b.role) roleStore.set(b.role);
    else roleStore.forget();
    if (b.company) companyStore.set(b.company);
    else companyStore.forget();
    save(list.slice(0, -1));
    return last.label;
  },
  clear() {
    save([]);
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

const lastLabel = () => undoStore.last();
export function useLastChange() {
  return useSyncExternalStore(undoStore.subscribe, lastLabel, () => null);
}
