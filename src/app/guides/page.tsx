import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { findTopic, getRoadmap, roadmaps } from "@/content";
import { GuideCard } from "@/components/guide-card";
import { SplitHeading } from "@/components/fx";
import { cn } from "@/lib/utils";

export const metadata = { title: "Guides" };

const PAGE = 12;

export default async function GuidesPage({ searchParams }: PageProps<"/guides">) {
  const sp = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 80) : "");
  const roadmap = str(sp.roadmap);
  const topic = str(sp.topic);
  const q = str(sp.q).trim();
  const sort = str(sp.sort) === "top" ? "top" : "new";
  const page = Math.max(1, Math.min(500, Number(str(sp.page)) || 1));

  const where: Prisma.GuideWhereInput = {
    ...(roadmap && getRoadmap(roadmap) ? { roadmapSlug: roadmap } : {}),
    ...(topic ? { topicId: topic } : {}),
    ...(q
      ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { summary: { contains: q, mode: "insensitive" } }, { tags: { has: q.toLowerCase() } }] }
      : {}),
  };

  const [total, guides] = await Promise.all([
    db.guide.count({ where }),
    db.guide.findMany({
      where,
      orderBy: sort === "top" ? [{ views: "desc" }, { createdAt: "desc" }] : { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { _count: { select: { resources: true, children: true } } },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const map = getRoadmap(roadmap);
  const topicInfo = map && topic ? findTopic(map, topic) : null;

  const href = (o: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { roadmap, topic, q, sort, ...o };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "sort" && v === "new") && !(k === "page" && Number(v) === 1)) p.set(k, String(v));
    const s = p.toString();
    return `/guides${s ? `?${s}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-6xl px-6 pt-40">
      <p className="label">My notes · mini roadmaps · resource packs</p>
      <SplitHeading className="font-display text-[clamp(2.4rem,5vw,4rem)] leading-tight">Guides</SplitHeading>
      {topicInfo && (
        <p className="mt-4 text-fog">
          Showing guides for <span className="text-paper">{topicInfo.topic.title}</span> in {map!.title} ·{" "}
          <Link className="underline underline-offset-4" href={href({ topic: undefined, page: undefined })}>clear</Link>
        </p>
      )}

      <div className="mt-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          <Link href={href({ roadmap: undefined, topic: undefined, page: undefined })} className={cn("rounded-full border px-4 py-2 text-sm transition", !roadmap ? "border-transparent bg-paper text-ink" : "border-line-2 text-fog hover:text-paper")}>All</Link>
          {roadmaps.map((m) => (
            <Link
              key={m.slug}
              href={href({ roadmap: m.slug, topic: undefined, page: undefined })}
              className={cn("rounded-full border px-4 py-2 text-sm transition", roadmap === m.slug ? "border-transparent text-white" : "border-line-2 text-fog hover:text-paper")}
              style={roadmap === m.slug ? { background: m.accent } : undefined}
            >
              {m.short}
            </Link>
          ))}
        </div>
        <form className="flex gap-2" action="/guides">
          {roadmap && <input type="hidden" name="roadmap" value={roadmap} />}
          <input name="q" defaultValue={q} placeholder="Search guides, tags…" className="input w-56" maxLength={80} />
          <select name="sort" defaultValue={sort} className="input w-28">
            <option value="new">Newest</option>
            <option value="top">Most viewed</option>
          </select>
          <button className="rounded-xl border border-line-2 px-4 text-sm text-fog hover:text-paper">Go</button>
        </form>
      </div>

      {guides.length ? (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {guides.map((g) => <GuideCard key={g.id} guide={g} />)}
        </div>
      ) : (
        <div className="mt-16 rounded-3xl border border-dashed border-line-2 p-16 text-center">
          <p className="font-display text-4xl">Nothing here yet.</p>
          <p className="mt-2 text-fog">Write notes, add videos, playlists, files and links for any topic.</p>
          <Link href={`/guides/new${roadmap ? `?roadmap=${roadmap}${topic ? `&topic=${topic}` : ""}` : ""}`} className="mt-6 inline-block rounded-full bg-paper px-6 py-3 text-ink">+ Write a guide</Link>
        </div>
      )}

      {pages > 1 && (
        <nav className="mt-12 flex items-center justify-center gap-2 font-mono text-sm">
          {page > 1 && <Link className="rounded-full border border-line-2 px-4 py-2" href={href({ page: page - 1 })}>← Prev</Link>}
          <span className="px-4 text-fog">{page} / {pages}</span>
          {page < pages && <Link className="rounded-full border border-line-2 px-4 py-2" href={href({ page: page + 1 })}>Next →</Link>}
        </nav>
      )}
    </div>
  );
}
