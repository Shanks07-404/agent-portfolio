"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, issueToken, passwordOk, SESSION_DAYS } from "@/lib/analytics/auth";
import { underLimit } from "@/lib/analytics/limit";

const cookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production" && process.env.VT3_INSECURE_COOKIE !== "1",
  sameSite: "strict" as const,
  path: "/admin",
};

export async function signIn(form: FormData) {
  const h = await headers();
  // 10 sign-in attempts per 15 minutes per network, right or wrong.
  const max = Number(process.env.VT3_LOGIN_LIMIT) || 10;
  if (!(await underLimit(h, "login", max, 15 * 60))) redirect("/admin?locked=1");

  const pass = String(form.get("password") ?? "");
  if (!passwordOk(pass)) {
    await new Promise((r) => setTimeout(r, 700)); // slow down guessing
    redirect("/admin?denied=1");
  }
  (await cookies()).set(ADMIN_COOKIE, issueToken(), { ...cookieBase, maxAge: SESSION_DAYS * 86400 });
  redirect("/admin");
}

export async function signOut() {
  (await cookies()).set(ADMIN_COOKIE, "", { ...cookieBase, maxAge: 0 });
  redirect("/admin");
}
