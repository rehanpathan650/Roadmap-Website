"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, checkPassword, cookieOptions, createSessionToken, ownerConfigured } from "@/lib/owner";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export type LoginState = { error?: string; remaining?: number } | null;

const safeNext = (v: unknown) => (typeof v === "string" && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/");

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  // Don't reveal setup details to visitors: the fix is documented in the README.
  if (!ownerConfigured()) return { error: "Sign-in isn't set up on this server yet." };
  const ip = await clientIp();
  const limit = await rateLimit(`login:${ip}`, 10, 15 * 60);
  if (!limit.ok) return { error: "Too many attempts. Try again in 15 minutes.", remaining: 0 };

  const password = String(form.get("password") ?? "").slice(0, 200);
  if (!password || !checkPassword(password)) return { error: "Wrong password.", remaining: limit.remaining };

  (await cookies()).set(COOKIE, createSessionToken(), cookieOptions());
  redirect(safeNext(form.get("next")));
}

export async function logout() {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}
