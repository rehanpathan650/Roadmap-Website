"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { assertOwner } from "@/lib/auth";
import { guideSchema, slugify } from "@/lib/validation";
import { findTopic, getRoadmap } from "@/content";
import { deleteStored } from "@/lib/storage";

export type GuideInput = {
  title: string;
  summary: string;
  content: string;
  roadmapSlug: string;
  topicId?: string;
  parentId?: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  tags: string[];
  resources: { kind: string; title: string; url: string; note?: string; free: boolean }[];
  attachmentIds: string[];
};

type Result = { ok: false; error: string } | { ok: true; slug: string };

async function validate(input: GuideInput) {
  const parsed = guideSchema.safeParse(input);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: `${i.path.join(".") || "input"}: ${i.message}` } as const;
  }
  const d = parsed.data;
  const map = getRoadmap(d.roadmapSlug);
  if (!map) return { error: "Unknown roadmap" } as const;
  if (d.topicId && !findTopic(map, d.topicId)) return { error: "Unknown topic" } as const;
  if (d.parentId && !(await db.guide.findUnique({ where: { id: d.parentId }, select: { id: true } }))) return { error: "Parent guide not found" } as const;
  return { data: d } as const;
}

const resourcesCreate = (rs: GuideInput["resources"]) => rs.map((r, position) => ({ ...r, kind: r.kind as never, note: r.note || null, position }));

export async function createGuide(input: GuideInput): Promise<Result> {
  await assertOwner();
  const v = await validate(input);
  if ("error" in v) return { ok: false, error: v.error! };
  const d = v.data;
  const slug = `${slugify(d.title) || "guide"}-${randomBytes(3).toString("hex")}`;

  const guide = await db.$transaction(async (tx) => {
    const g = await tx.guide.create({
      data: {
        slug,
        title: d.title,
        summary: d.summary,
        content: d.content,
        roadmapSlug: d.roadmapSlug,
        topicId: d.topicId || null,
        parentId: d.parentId || null,
        level: d.level,
        tags: [...new Set(d.tags)],
        resources: { create: resourcesCreate(d.resources) },
      },
    });
    if (d.attachmentIds.length) await tx.attachment.updateMany({ where: { id: { in: d.attachmentIds }, guideId: null }, data: { guideId: g.id } });
    return g;
  });

  revalidatePath("/guides");
  return { ok: true, slug: guide.slug };
}

export async function updateGuide(id: string, input: GuideInput): Promise<Result> {
  await assertOwner();
  const existing = await db.guide.findUnique({ where: { id: String(id) }, select: { id: true, slug: true } });
  if (!existing) return { ok: false, error: "Not found" };
  // Prevent cycles in the guide tree (A -> B -> A).
  for (let cur = input.parentId || null, hops = 0; cur && hops < 50; hops++) {
    if (cur === existing.id) return { ok: false, error: "A guide can't be nested under itself" };
    cur = (await db.guide.findUnique({ where: { id: cur }, select: { parentId: true } }))?.parentId ?? null;
  }

  const v = await validate(input);
  if ("error" in v) return { ok: false, error: v.error! };
  const d = v.data;

  await db.$transaction(async (tx) => {
    await tx.resource.deleteMany({ where: { guideId: existing.id } });
    await tx.guide.update({
      where: { id: existing.id },
      data: {
        title: d.title,
        summary: d.summary,
        content: d.content,
        roadmapSlug: d.roadmapSlug,
        topicId: d.topicId || null,
        parentId: d.parentId || null,
        level: d.level,
        tags: [...new Set(d.tags)],
        resources: { create: resourcesCreate(d.resources) },
      },
    });
    if (d.attachmentIds.length) await tx.attachment.updateMany({ where: { id: { in: d.attachmentIds }, guideId: null }, data: { guideId: existing.id } });
  });

  revalidatePath(`/guides/${existing.slug}`);
  return { ok: true, slug: existing.slug };
}

export async function deleteGuide(id: string) {
  await assertOwner();
  const g = await db.guide.findUnique({ where: { id: String(id) }, include: { attachments: { select: { key: true } } } });
  if (!g) return;
  await db.guide.delete({ where: { id: g.id } });
  await Promise.all(g.attachments.map((a) => deleteStored(a.key)));
  revalidatePath("/guides");
  redirect("/guides");
}

export async function removeAttachment(attachmentId: string) {
  await assertOwner();
  const a = await db.attachment.findUnique({ where: { id: String(attachmentId) } });
  if (!a) return { ok: false as const };
  await db.attachment.delete({ where: { id: a.id } });
  await deleteStored(a.key);
  return { ok: true as const };
}
