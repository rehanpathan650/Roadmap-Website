"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertOwner } from "@/lib/auth";
import { findTopic, getRoadmap } from "@/content";
import { parseYouTube } from "@/lib/youtube";

const linkSchema = z.object({
  url: z
    .string()
    .trim()
    .max(2000)
    .url("Enter a valid URL")
    .refine((v) => /^https?:\/\//i.test(v), "Only http(s) links"),
  title: z.string().trim().max(160).optional(),
});

export type TopicLinkDTO = { id: string; kind: string; title: string; url: string };

export async function addTopicLink(roadmapSlug: string, topicId: string, input: { url: string; title?: string }) {
  await assertOwner();
  const map = getRoadmap(String(roadmapSlug));
  if (!map || !findTopic(map, String(topicId))) return { ok: false as const, error: "Unknown topic" };
  const parsed = linkSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0].message };
  const { url } = parsed.data;
  if ((await db.topicLink.count({ where: { roadmapSlug: map.slug, topicId } })) >= 100) return { ok: false as const, error: "Too many links on this topic" };

  const yt = parseYouTube(url);
  const kind = yt ? (yt.list && !yt.video ? "PLAYLIST" : "VIDEO") : /\.pdf($|\?)/i.test(url) ? "BOOK" : "LINK";
  let title = parsed.data.title || "";
  if (!title && yt) title = await youTubeTitle(url);
  if (!title) {
    try {
      const u = new URL(url);
      title = yt ? (kind === "PLAYLIST" ? "YouTube playlist" : "YouTube video") : u.hostname.replace(/^www\./, "") + (u.pathname.length > 1 ? u.pathname : "");
    } catch {
      title = url;
    }
  }
  const link = await db.topicLink.create({
    data: { roadmapSlug: map.slug, topicId, kind, title: title.slice(0, 160), url },
    select: { id: true, kind: true, title: true, url: true },
  });
  revalidatePath(`/roadmaps/${map.slug}`);
  return { ok: true as const, link: link as TopicLinkDTO };
}

export async function removeTopicLink(id: string) {
  await assertOwner();
  const l = await db.topicLink.findUnique({ where: { id: String(id) } });
  if (!l) return { ok: false as const };
  await db.topicLink.delete({ where: { id: l.id } });
  revalidatePath(`/roadmaps/${l.roadmapSlug}`);
  return { ok: true as const };
}

// Look up a YouTube video/playlist title via oEmbed (no API key). Best effort, 4s timeout.
async function youTubeTitle(url: string) {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { cache: "no-store", signal: AbortSignal.timeout(4000) });
    if (!res.ok) return "";
    const j = (await res.json()) as { title?: unknown; author_name?: unknown };
    return typeof j.title === "string" ? (typeof j.author_name === "string" ? `${j.title} — ${j.author_name}` : j.title) : "";
  } catch {
    return "";
  }
}
