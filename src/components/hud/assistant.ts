"use client";

import { useSyncExternalStore } from "react";

/**
 * VT-3's voice: a tiny store for the conversation log and whether it is
 * speaking. The core, the command line and the scan panel all read it.
 */
export type MsgLink = { label: string; href: string };
export type Msg = { id: number; from: "vt3" | "you"; text: string; links?: MsgLink[] };

type State = { log: Msg[]; speaking: boolean; typed: string };

let state: State = { log: [], speaking: false, typed: "" };
const listeners = new Set<() => void>();
let id = 0;
let timer: number | undefined;

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export const assistant = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  you(text: string) {
    set({ log: [...state.log, { id: ++id, from: "you" as const, text }].slice(-12) });
  },
  say(text: string, links?: MsgLink[]) {
    window.clearTimeout(timer);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const log = [...state.log, { id: ++id, from: "vt3" as const, text, ...(links?.length ? { links } : {}) }].slice(-12);
    if (reduce) {
      set({ log, typed: text, speaking: false });
      return;
    }
    set({ log, typed: "", speaking: true });
    let i = 0;
    const step = () => {
      i += 2;
      set({ typed: text.slice(0, i) });
      if (i < text.length) timer = window.setTimeout(step, 18);
      else timer = window.setTimeout(() => set({ speaking: false }), 300);
    };
    step();
  },
};

const SERVER: State = { log: [], speaking: false, typed: "" };

export function useAssistant() {
  return useSyncExternalStore(assistant.subscribe, assistant.get, () => SERVER);
}

const speakingNow = () => state.speaking;
/** Just the speaking flag: components that only need this don't re-render per character. */
export function useSpeaking() {
  return useSyncExternalStore(assistant.subscribe, speakingNow, () => false);
}
