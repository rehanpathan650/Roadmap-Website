"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { assertOwner } from "@/lib/auth";
import { platformSchema } from "@/lib/validation";
import { isPlatform, refreshAccount } from "@/lib/platforms";

export type AccountFormState = { error?: string; ok?: boolean } | null;

export async function saveAccount(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  await assertOwner();
  const parsed = platformSchema.safeParse({ platform: form.get("platform"), handle: form.get("handle") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { platform, handle } = parsed.data;
  await db.platformAccount.upsert({
    where: { platform },
    create: { platform, handle },
    update: { handle, stats: Prisma.DbNull, error: null, fetchedAt: null },
  });
  const acc = await refreshAccount(platform);
  revalidatePath("/");
  revalidatePath("/accounts");
  if (acc?.error && !acc.stats) return { error: `Saved, but couldn't load stats: ${acc.error}` };
  return { ok: true };
}

export async function removeAccount(platform: string) {
  await assertOwner();
  if (!isPlatform(String(platform))) return;
  await db.platformAccount.deleteMany({ where: { platform } });
  revalidatePath("/");
  revalidatePath("/accounts");
}

export async function refreshNow(platform: string) {
  await assertOwner();
  if (!isPlatform(String(platform))) return;
  await refreshAccount(platform);
  revalidatePath("/");
  revalidatePath("/accounts");
}
