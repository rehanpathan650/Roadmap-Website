import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Download, FileText, GitBranch, Pencil } from "lucide-react";
import { db } from "@/lib/db";
import { findTopic, getRoadmap } from "@/content";
import { KindBadge, kindMeta } from "@/components/kind-badge";
import { GuideCard } from "@/components/guide-card";
import { YouTubeToggle } from "@/components/youtube-embed";
import { SplitHeading, Reveal } from "@/components/fx";
import { formatBytes, timeAgo, ink } from "@/lib/utils";
import { deleteGuide } from "@/actions/guides";

async function load(slug: string) {
  return db.guide.findUnique({
    where: { slug },
    include: {
      resources: { orderBy: { position: "asc" } },
      attachments: { select: { id: true, filename: true, mimeType: true, size: true } },
      parent: { select: { slug: true, title: true } },
      children: {
        orderBy: { createdAt: "asc" },
        include: { _count: { select: { resources: true, children: true } } },
      },
    },
  });
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">) {
  const g = await db.guide.findUnique({ where: { slug: (await params).slug }, select: { title: true, summary: true } });
  return g ? { title: g.title, description: g.summary } : {};
}

export default async function GuidePage({ params }: PageProps<"/guides/[slug]">) {
  const { slug } = await params;
  const guide = await load(slug);
  if (!guide) notFound();
  const map = getRoadmap(guide.roadmapSlug);
  const topic = map && guide.topicId ? findTopic(map, guide.topicId) : null;
  const accent = map?.accent ?? "#2563eb";
  await db.guide.update({ where: { id: guide.id }, data: { views: { increment: 1 } } });

  const grouped = Object.entries(
    guide.resources.reduce<Record<string, typeof guide.resources>>((acc, r) => ((acc[r.kind] ??= []).push(r), acc), {}),
  );

  return (
    <article style={{ ["--accent" as string]: accent }}>
      <header className="relative overflow-hidden pb-12 pt-40">
        <div className="pointer-events-none absolute -top-48 left-1/2 size-[46rem] -translate-x-1/2 rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${accent}22, transparent 60%)` }} />
        <div className="relative mx-auto max-w-3xl px-6">
          <nav className="flex flex-wrap items-center gap-2 font-mono text-xs uppercase tracking-widest text-fog">
            {map && <Link href={`/roadmaps/${map.slug}`} style={{ color: ink(accent) }}>{map.title}</Link>}
            {topic && <><span>/</span><span>{topic.topic.title}</span></>}
            {guide.parent && <><span>/</span><Link className="hover:text-paper" href={`/guides/${guide.parent.slug}`}>{guide.parent.title}</Link></>}
          </nav>
          <SplitHeading className="mt-6 font-display text-[clamp(2.2rem,5vw,3.4rem)] leading-tight">{guide.title}</SplitHeading>
          <p className="mt-5 text-lg text-fog">{guide.summary}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-fog">
            <span>{timeAgo(guide.createdAt)}</span>
            <span>{guide.level}</span>
            <span>{guide.views} views</span>
            {guide.tags.map((t) => (
              <Link key={t} href={`/guides?q=${encodeURIComponent(t)}`} className="rounded-full border border-line-2 px-2.5 py-0.5 text-xs hover:text-paper">#{t}</Link>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href={`/guides/new?roadmap=${guide.roadmapSlug}${guide.topicId ? `&topic=${guide.topicId}` : ""}&parent=${guide.id}`} className="flex items-center gap-2 rounded-full border border-line-2 px-4 py-2 text-sm text-fog hover:text-paper">
              <GitBranch size={15} /> Add sub-guide
            </Link>
            <Link href={`/guides/${guide.slug}/edit`} className="flex items-center gap-2 rounded-full border border-line-2 px-4 py-2 text-sm text-fog hover:text-paper"><Pencil size={14} /> Edit</Link>
            <form action={deleteGuide.bind(null, guide.id)}>
              <button className="rounded-full px-3 py-2 text-sm text-red-600/80 hover:text-red-600">Delete</button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-6">
        <div className="prose-hub">
          {/* Raw HTML is never rendered (no rehype-raw); react-markdown's default urlTransform strips javascript: URLs. */}
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{ a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}
          >
            {guide.content}
          </ReactMarkdown>
        </div>

        {grouped.length > 0 && (
          <section className="mt-20">
            <p className="label">Resources</p>
            <h2 className="font-display text-3xl">Watch, read, practice</h2>
            <div className="mt-8 space-y-8">
              {grouped.map(([kind, list]) => (
                <div key={kind}>
                  <p className="mb-3 font-mono text-xs uppercase tracking-widest" style={{ color: ink(kindMeta(kind).color) }}>{kindMeta(kind).label}s</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {list.map((r, i) => (
                      <Reveal key={r.id} delay={i * 0.04}>
                        <div className="flex h-full flex-wrap items-start gap-3 rounded-2xl border border-line bg-ink-2 p-4 transition hover:border-[color:var(--accent)]">
                          <KindBadge kind={r.kind} />
                          <a href={r.url} target="_blank" rel="noopener noreferrer" className="group min-w-0 flex-1">
                            <p className="font-medium leading-snug group-hover:underline">{r.title}</p>
                            {r.note && <p className="mt-1 text-sm text-fog">{r.note}</p>}
                            <p className="mt-2 truncate font-mono text-[11px] text-fog/70">{hostOf(r.url)}{!r.free && " · paid"}</p>
                          </a>
                          <YouTubeToggle url={r.url} title={r.title} />
                        </div>
                      </Reveal>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {guide.attachments.length > 0 && (
          <section className="mt-16">
            <p className="label">Files</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {guide.attachments.map((a) => (
                <a key={a.id} href={`/api/files/${a.id}`} target="_blank" rel="noopener" className="flex items-center gap-3 rounded-2xl border border-line bg-ink-2 p-4 transition hover:border-line-2">
                  <FileText size={20} className="text-accent-ink" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{a.filename}</p>
                    <p className="font-mono text-[11px] text-fog">{formatBytes(a.size)}</p>
                  </div>
                  <Download size={16} className="text-fog" />
                </a>
              ))}
            </div>
          </section>
        )}
      </div>

      {guide.children.length > 0 && (
        <section className="mx-auto mt-20 max-w-6xl px-6">
          <p className="label">Go deeper</p>
          <h2 className="font-display text-3xl">Sub-guides</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {guide.children.map((c) => <GuideCard key={c.id} guide={c} />)}
          </div>
        </section>
      )}

    </article>
  );
}
