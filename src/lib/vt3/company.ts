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

/** A hiring focus the visitor stated ("hiring for backend"). Browser-only. */
const ROLE_KEY = "vt3_role";
export const roleStore = {
  get(): Role | null {
    try {
      return (localStorage.getItem(ROLE_KEY) as Role | null) ?? null;
    } catch {
      return null;
    }
  },
  set(r: Role) {
    try {
      localStorage.setItem(ROLE_KEY, r);
    } catch {}
  },
  forget() {
    try {
      localStorage.removeItem(ROLE_KEY);
    } catch {}
  },
};
