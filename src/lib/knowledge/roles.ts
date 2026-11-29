/** Hiring focuses. Plain data, safe to import in browser code (no zod). */
export const ROLES = ["ml", "agents", "backend", "research"] as const;
export type RoleName = (typeof ROLES)[number];
