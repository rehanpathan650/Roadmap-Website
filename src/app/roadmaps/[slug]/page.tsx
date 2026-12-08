import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { getRoadmap, topicCount, totalWeeks } from "@/content";
import { db } from "@/lib/db";
import { RoadmapView } from "@/components/roadmap-view";
import { Reveal, SplitHeading } from "@/components/fx";
import { KindBadge } from "@/components/kind-badge";
import { GuideCard } from "@/components/guide-card";
import type { ProgressValue } from "@/actions/progress";
import { ink } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/roadmaps/[slug]">) {
  const m = getRoadmap((await params).slug);
  return m ? { title: m.title, description: m.tagline } : {};
}

export default async function RoadmapPage({ params }: PageProps<"/roadmaps/[slug]">) {
  const { slug } = await params;
  const map = getRoadmap(slug);
  if (!map) notFound();

  const [progress, guides, counts, topicLinks] = await Promise.all([
    db.progress.findMany({ where: { roadmapSlug: map.slug }, select: { topicId: true, status: true } }),
    db.guide.findMany({
      where: { roadmapSlug: map.slug, parentId: null },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { _count: { select: { resources: true, children: true } } },
    }),
    db.guide.groupBy({ by: ["topicId"], where: { roadmapSlug: map.slug, topicId: { not: null } }, _count: { _all: true } }),
    db.topicLink.findMany({ where: { roadmapSlug: map.slug }, orderBy: { createdAt: "asc" }, select: { id: true, topicId: true, kind: true, title: true, url: true } }),
  ]);
  const links: Record<string, { id: string; kind: string; title: string; url: string }[]> = {};
  for (const { topicId, ...l } of topicLinks) (links[topicId] ??= []).push(l);

  const initial: Record<string, ProgressValue> = Object.fromEntries(progress.map((p) => [p.topicId, p.status as ProgressValue]));
  const guideCounts = Object.fromEntries(counts.map((c) => [c.topicId!, c._count._all]));

  return (
    <div style={{ ["--accent" as string]: map.accent }}>
      <header className="relative overflow-hidden pb-16 pt-40">
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -top-40 left-1/2 size-[50rem] -translate-x-1/2 rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${map.accent}22, transparent 60%)` }} />
        <div className="relative mx-auto max-w-6xl px-6">
          <Link href="/" className="font-mono text-xs uppercase tracking-widest text-fog hover:text-paper">← Dashboard</Link>
          <div className="mt-8 font-mono text-6xl" style={{ color: ink(map.accent) }}>{map.glyph}</div>
          <SplitHeading className="mt-4 font-display text-[clamp(2.6rem,6vw,4.5rem)] leading-tight">{map.title}</SplitHeading>
          <p className="mt-6 max-w-2xl text-lg text-fog">{map.description}</p>
          <div className="mt-8 flex flex-wrap gap-8 font-mono text-xs uppercase tracking-widest text-fog">
            <span><span className="font-display text-3xl normal-case text-paper">{map.stages.length}</span> stages</span>
            <span><span className="font-display text-3xl normal-case text-paper">{topicCount(map)}</span> topics</span>
            <span><span className="font-display text-3xl normal-case text-paper">~{totalWeeks(map)}</span> weeks</span>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-2">
            <span className="label mb-0 mr-2">Curated from</span>
            {map.basedOn.map((b) => (
              <a key={b.url} href={b.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-line-2 px-3 py-1.5 text-xs text-fog transition hover:border-[color:var(--accent)] hover:text-paper">
                {b.title} <ExternalLink size={11} />
              </a>
            ))}
          </div>
        </div>
      </header>

      <RoadmapView map={map} initial={initial} guideCounts={guideCounts} links={links} />

      <section className="mx-auto mt-10 max-w-6xl px-6">
        <Reveal>
          <p className="label">The library</p>
          <h2 className="font-display text-4xl">Top resources for this path</h2>
        </Reveal>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {map.library.map((r, i) => (
            <Reveal key={r.url} delay={i * 0.04}>
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="group flex h-full flex-col justify-between gap-6 rounded-2xl border border-line bg-ink-2 p-5 transition hover:-translate-y-1 hover:border-[color:var(--accent)]">
                <KindBadge kind={r.kind} withLabel />
                <div>
                  <p className="font-medium leading-snug">{r.title}</p>
                  <p className="mt-1 text-xs text-fog">{r.free === false ? "Paid" : "Free"}</p>
                </div>
              </a>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-6">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label">Mini roadmaps</p>
            <h2 className="font-display text-4xl">My guides</h2>
          </div>
          <div className="flex gap-3 text-sm">
            <Link href={`/guides?roadmap=${map.slug}`} className="rounded-full border border-line-2 px-4 py-2 text-fog hover:text-paper">See all</Link>
            <Link href={`/guides/new?roadmap=${map.slug}`} className="rounded-full px-4 py-2 text-white" style={{ background: map.accent }}>+ Write a guide</Link>
          </div>
        </Reveal>
        {guides.length ? (
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {guides.map((g) => <GuideCard key={g.id} guide={g} />)}
          </div>
        ) : (
          <p className="mt-8 text-fog">No guides yet. Write one for any topic: notes, videos, playlists, files.</p>
        )}
      </section>
    </div>
  );
}
