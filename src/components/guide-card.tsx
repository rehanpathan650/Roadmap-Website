import Link from "next/link";
import { GitBranch, Layers } from "lucide-react";
import { getRoadmap } from "@/content";
import { timeAgo, ink } from "@/lib/utils";
import { TiltCard } from "./fx";

export type GuideCardData = {
  slug: string;
  title: string;
  summary: string;
  roadmapSlug: string;
  level: string;
  createdAt: Date;
  _count: { resources: number; children: number };
};

export function GuideCard({ guide }: { guide: GuideCardData }) {
  const map = getRoadmap(guide.roadmapSlug);
  const accent = map?.accent ?? "#2563eb";
  return (
    <TiltCard accent={accent} className="relative h-full overflow-hidden rounded-3xl border border-line bg-ink-2 transition-colors hover:border-line-2">
      <Link href={`/guides/${guide.slug}`} className="focus-ring relative flex h-full flex-col rounded-3xl p-6">
        <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-widest">
          <span style={{ color: ink(accent) }}>{map?.short ?? guide.roadmapSlug}</span>
          <span className="text-fog">{guide.level}</span>
        </div>
        <h3 className="mt-4 font-display text-xl leading-snug">{guide.title}</h3>
        <p className="mt-3 line-clamp-3 text-sm text-fog">{guide.summary}</p>
        <div className="mt-auto flex items-center justify-between pt-6 text-xs text-fog">
          <span>{timeAgo(guide.createdAt)}</span>
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1"><Layers size={13} />{guide._count.resources}</span>
            <span className="flex items-center gap-1"><GitBranch size={13} />{guide._count.children}</span>
          </span>
        </div>
      </Link>
    </TiltCard>
  );
}
