import "server-only";
import { createHmac } from "node:crypto";
import { hit } from "./store";

/**
 * Rate limiting without storing addresses: the client IP is hashed with a
 * server secret into a short id that only lives as long as the window.
 */
function clientId(h: Headers, scope: string) {
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const salt = process.env.ADMIN_KEY || "vt3-dev";
  return createHmac("sha256", salt).update(`${scope}:${ip}`).digest("base64url").slice(0, 22);
}

/** True when this client is still under `max` requests per `windowSec`. */
export async function underLimit(h: Headers, scope: string, max: number, windowSec: number) {
  try {
    return (await hit(clientId(h, scope), windowSec)) <= max;
  } catch {
    return true; // a store outage should not take the site down
  }
}
