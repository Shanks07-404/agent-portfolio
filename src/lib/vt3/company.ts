"use client";

import type { Role } from "@/lib/knowledge";
import { ROLES } from "@/lib/knowledge/roles";

const isRole = (r: unknown): r is Role => typeof r === "string" && (ROLES as readonly string[]).includes(r);
const isStr = (v: unknown, max = 120): v is string => typeof v === "string" && v.length <= max;

/** Stored values can be stale or edited by hand: accept only the exact shape. */
function valid(c: unknown): c is CompanyCtx {
  if (!c || typeof c !== "object") return false;
  const o = c as Record<string, unknown>;
  return (
    isStr(o.slug, 60) && isStr(o.company) && isStr(o.roleTitle) && isRole(o.role) &&
    Array.isArray(o.pin) && o.pin.length <= 10 && o.pin.every((x) => isStr(x, 60))
  );
}

/** The company a visitor arrived for, via a tailored /for/<slug> link. Browser-only. */
export type CompanyCtx = { slug: string; company: string; roleTitle: string; role: Role; pin: string[] };

const KEY = "vt3_company";

export const companyStore = {
  get(): CompanyCtx | null {
    try {
      const c: unknown = JSON.parse(localStorage.getItem(KEY) || "null");
      return valid(c) ? c : null;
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
      const r = localStorage.getItem(ROLE_KEY);
      return isRole(r) ? r : null;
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
