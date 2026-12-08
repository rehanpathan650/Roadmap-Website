"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { assertOwner } from "@/lib/auth";
import { PLATFORMS, isPlatform, refreshAccount } from "@/lib/platforms";
import { parseProfileInput, type PlatformKey } from "@/lib/profile-input";
import { LINK_ONLY, VERIFY_TTL_MS, checkExists, checkProof, newCode } from "@/lib/verify";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export type ConnectResult =
  | { kind: "error"; message: string }
  | { kind: "pending"; platform: PlatformKey; handle: string; message: string }
  | { kind: "connected"; platform: PlatformKey; handle: string; message: string };

const done = () => {
  revalidatePath("/");
  revalidatePath("/accounts");
};

/** Step 1: parse the URL/handle, check the profile exists, issue a verification code. */
export async function startConnect(input: string, platformHint: string | null): Promise<ConnectResult> {
  await assertOwner();
  if (!(await rateLimit(`connect:${await clientIp()}`, 30, 600)).ok) return { kind: "error", message: "Too many attempts. Wait a few minutes." };

  const parsed = parseProfileInput(String(input ?? "").slice(0, 300), platformHint);
  if (!parsed.ok) return { kind: "error", message: parsed.error };
  if (!parsed.platform) return { kind: "error", message: "Pick the platform, or paste the full profile link." };
  const { platform, handle } = parsed;
  const label = PLATFORMS[platform].label;

  const existing = await db.platformAccount.findUnique({ where: { platform } });
  if (existing?.verified && existing.handle.toLowerCase() === handle.toLowerCase()) return { kind: "connected", platform, handle: existing.handle, message: `${label} @${existing.handle} is already connected.` };

  const missing = await checkExists(platform, handle);
  if (missing) return { kind: "error", message: missing };

  // CodeChef and Kaggle have no public data to read, so they're saved as plain (unverified) profile links.
  if (LINK_ONLY.includes(platform)) {
    await db.platformAccount.upsert({
      where: { platform },
      create: { platform, handle, verified: false },
      update: { handle, verified: false, pendingHandle: null, verifyCode: null, verifyStartedAt: null },
    });
    done();
    return { kind: "connected", platform, handle, message: `${label} link saved (link only, ${label} has no public data to verify against).` };
  }

  const pending = { pendingHandle: handle, verifyCode: newCode(), verifyStartedAt: new Date() };
  await db.platformAccount.upsert({
    where: { platform },
    // A brand-new row keeps verified=false until the proof check passes.
    create: { platform, handle, verified: false, ...pending },
    // An already-verified account stays connected (and keeps its stats) until the new one is proven.
    update: pending,
  });
  done();
  return { kind: "pending", platform, handle, message: `Found ${label} user @${handle}. Prove it's yours to connect it.` };
}

/** Step 2: check the proof. On success the account becomes connected and stats are fetched. */
export async function verifyConnect(platform: string): Promise<ConnectResult> {
  await assertOwner();
  if (!isPlatform(String(platform))) return { kind: "error", message: "Unknown platform." };
  if (!(await rateLimit(`verify:${await clientIp()}`, 40, 600)).ok) return { kind: "error", message: "Too many checks. Wait a few minutes." };
  const p = platform as PlatformKey;
  const acc = await db.platformAccount.findUnique({ where: { platform: p } });
  if (!acc?.pendingHandle || !acc.verifyCode || !acc.verifyStartedAt) return { kind: "error", message: "Nothing to verify. Start again." };
  if (Date.now() - acc.verifyStartedAt.getTime() > VERIFY_TTL_MS) return { kind: "error", message: "That code expired (30 minutes). Press Cancel and start again for a new code." };

  const problem = await checkProof(p, acc.pendingHandle, acc.verifyCode, acc.verifyStartedAt);
  if (problem) return { kind: "error", message: problem };

  const handle = acc.pendingHandle;
  await db.platformAccount.update({
    where: { platform: p },
    data: { handle, verified: true, pendingHandle: null, verifyCode: null, verifyStartedAt: null, stats: Prisma.DbNull, error: null, fetchedAt: null },
  });
  const fresh = await refreshAccount(p);
  done();
  const note = fresh?.error ? ` Stats couldn't load yet (${fresh.error}); they'll retry automatically.` : "";
  return { kind: "connected", platform: p, handle, message: `Verified! ${PLATFORMS[p].label} @${handle} is connected.${note}` };
}

/** Abandon a pending connection (keeps an already-verified account as it was). */
export async function cancelConnect(platform: string) {
  await assertOwner();
  if (!isPlatform(String(platform))) return;
  const acc = await db.platformAccount.findUnique({ where: { platform } });
  if (!acc) return;
  if (acc.verified) await db.platformAccount.update({ where: { platform }, data: { pendingHandle: null, verifyCode: null, verifyStartedAt: null } });
  else await db.platformAccount.delete({ where: { platform } });
  done();
}

export async function removeAccount(platform: string) {
  await assertOwner();
  if (!isPlatform(String(platform))) return;
  await db.platformAccount.deleteMany({ where: { platform } });
  done();
}

export async function refreshNow(platform: string) {
  await assertOwner();
  if (!isPlatform(String(platform))) return;
  await refreshAccount(platform);
  done();
}
