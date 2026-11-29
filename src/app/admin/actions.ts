"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, issueToken, passwordOk, SESSION_DAYS } from "@/lib/analytics/auth";

export async function signIn(form: FormData) {
  const pass = String(form.get("password") ?? "");
  if (!passwordOk(pass)) {
    await new Promise((r) => setTimeout(r, 700)); // slow down guessing
    redirect("/admin?denied=1");
  }
  (await cookies()).set(ADMIN_COOKIE, issueToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && process.env.VT3_INSECURE_COOKIE !== "1",
    sameSite: "strict",
    path: "/admin",
    maxAge: SESSION_DAYS * 86400,
  });
  redirect("/admin");
}

export async function signOut() {
  (await cookies()).delete({ name: ADMIN_COOKIE, path: "/admin" });
  redirect("/admin");
}
