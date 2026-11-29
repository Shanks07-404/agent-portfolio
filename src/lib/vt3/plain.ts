"use client";

import { useSyncExternalStore } from "react";
import { profileStore } from "./profile";

/**
 * Plain view: the visitor turns tailoring off. The page stops reordering,
 * hides VT-3's notes and stops narrating. VT-3 still answers when asked.
 * The boot script sets <html data-plain> before paint, so there is no flash.
 */
const KEY = "vt3_plain";
const listeners = new Set<() => void>();

function read() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export const plainStore = {
  get: read,
  set(on: boolean) {
    try {
      if (on) localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    } catch {}
    const d = document.documentElement;
    if (on) {
      d.dataset.plain = "1";
      delete d.dataset.persona;
    } else {
      delete d.dataset.plain;
      const p = profileStore.get().persona;
      if (p) d.dataset.persona = p;
    }
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function usePlain() {
  return useSyncExternalStore(plainStore.subscribe, plainStore.get, () => false);
}
