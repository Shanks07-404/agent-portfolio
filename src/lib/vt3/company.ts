"use client";

import type { Role } from "@/lib/knowledge";

/** The company a visitor arrived for, via a tailored /for/<slug> link. Browser-only. */
export type CompanyCtx = { slug: string; company: string; roleTitle: string; role: Role; pin: string[] };

const KEY = "vt3_company";

export const companyStore = {
  get(): CompanyCtx | null {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "null") as CompanyCtx | null;
    } catch {
      return null;
    }
  },
  set(c: CompanyCtx) {
    try {
      localStorage.setItem(KEY, JSON.stringify(c));
    } catch {}
  },
  forget() {
    try {
      localStorage.removeItem(KEY);
    } catch {}
  },
};
