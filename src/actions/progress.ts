"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { assertOwner } from "@/lib/auth";
import { findTopic, getRoadmap } from "@/content";

export type ProgressValue = "NONE" | "IN_PROGRESS" | "DONE";

export async function setTopicProgress(roadmapSlug: string, topicId: string, value: ProgressValue) {
  await assertOwner();
  // Only accept topics that exist in the curated content.
  const map = getRoadmap(String(roadmapSlug));
  if (!map || !findTopic(map, String(topicId))) return { ok: false as const, error: "NOT_FOUND" };
  if (!["NONE", "IN_PROGRESS", "DONE"].includes(value)) return { ok: false as const, error: "BAD" };

  if (value === "NONE") {
    await db.progress.deleteMany({ where: { roadmapSlug: map.slug, topicId } });
  } else {
    await db.progress.upsert({
      where: { roadmapSlug_topicId: { roadmapSlug: map.slug, topicId } },
      create: { roadmapSlug: map.slug, topicId, status: value },
      update: { status: value },
    });
  }
  revalidatePath("/");
  return { ok: true as const };
}
