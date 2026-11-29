import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Owner-only dashboard session: a signed, expiring token in an httpOnly
 * cookie. The secret is ADMIN_KEY, so changing it signs everyone out.
 */
export const ADMIN_COOKIE = "vt3_owner";
export const SESSION_DAYS = 30;

const secret = () => process.env.ADMIN_KEY ?? "";

// Session signatures use a key derived from ADMIN_KEY, never the password itself.
function sign(payload: string) {
  const k = createHmac("sha256", secret()).update("vt3-session-v1").digest();
  return createHmac("sha256", k).update(payload).digest("base64url");
}

/** Constant-time compare that also hides the length of the secret. */
function same(a: string, b: string) {
  const h = (s: string) => createHmac("sha256", "vt3-compare").update(s).digest();
  return timingSafeEqual(h(a), h(b));
}

/** At least 16 characters, so a weak or placeholder key never opens the dashboard. */
export const keyStrong = () => secret().length >= 16;

export function passwordOk(given: string) {
  return keyStrong() && given.length <= 256 && same(given, secret());
}

export function issueToken() {
  const exp = String(Date.now() + SESSION_DAYS * 86400000);
  return `${exp}.${sign(`owner:${exp}`)}`;
}

export function tokenOk(token: string | undefined) {
  if (!keyStrong() || !token || token.length > 200) return false;
  const [exp, sig, extra] = token.split(".");
  if (!exp || !sig || extra !== undefined || !/^\d{13}$/.test(exp)) return false;
  const t = Number(exp);
  if (t < Date.now() || t > Date.now() + SESSION_DAYS * 86400000 + 60000) return false;
  return same(sig, sign(`owner:${exp}`));
}
