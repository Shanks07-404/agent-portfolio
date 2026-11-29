import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Owner-only dashboard session: a signed, expiring token in an httpOnly
 * cookie. The secret is ADMIN_KEY, so changing it signs everyone out.
 */
export const ADMIN_COOKIE = "vt3_owner";
export const SESSION_DAYS = 30;

const secret = () => process.env.ADMIN_KEY ?? "";

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function passwordOk(given: string) {
  return !!secret() && same(given, secret());
}

export function issueToken() {
  const exp = String(Date.now() + SESSION_DAYS * 86400000);
  return `${exp}.${sign(`owner:${exp}`)}`;
}

export function tokenOk(token: string | undefined) {
  if (!secret() || !token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return same(sig, sign(`owner:${exp}`));
}
