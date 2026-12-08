"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, MAX_AGE, checkPassword, createSessionToken, ownerConfigured } from "@/lib/owner";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export type LoginState = { error?: string } | null;

const safeNext = (v: unknown) => (typeof v === "string" && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/");

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!ownerConfigured()) return { error: "No password set yet. Run `npm.cmd run set-password` in the project folder, then restart the app." };
  const ip = await clientIp();
  if (!(await rateLimit(`login:${ip}`, 10, 15 * 60)).ok) return { error: "Too many attempts. Try again in 15 minutes." };

  const password = String(form.get("password") ?? "").slice(0, 200);
  if (!password || !checkPassword(password)) return { error: "Wrong password." };

  (await cookies()).set(COOKIE, createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true" || process.env.VERCEL === "1",
    path: "/",
    maxAge: MAX_AGE,
  });
  redirect(safeNext(form.get("next")));
}

export async function logout() {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}
