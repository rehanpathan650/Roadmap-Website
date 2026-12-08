import Link from "next/link";
import { AlertTriangle, CheckCircle2, ExternalLink, Info, Target } from "lucide-react";
import type { CfCoach, Insight, LcCoach, Pick } from "@/lib/coach";
import { timeAgo } from "@/lib/utils";

const TONE = {
  good: { icon: CheckCircle2, color: "#15803d", label: "Going well" },
  warn: { icon: AlertTriangle, color: "#b45309", label: "Needs work" },
  info: { icon: Info, color: "#1d4ed8", label: "Note" },
} as const;

export function Insights({ items }: { items: Insight[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {items.map((i) => {
        const t = TONE[i.tone];
        const Icon = t.icon;
        const inner = (
          <>
            <Icon size={16} className="mt-0.5 shrink-0" style={{ color: t.color }} aria-label={t.label} />
            <span>
              <span className="block text-sm font-medium">{i.title}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-fog">{i.body}</span>
            </span>
          </>
        );
        const cls = "flex h-full gap-2.5 rounded-xl border border-line bg-ink p-3";
        return (
          <li key={i.title}>
            {i.href ? (
              i.href.startsWith("/") ? <Link href={i.href} className={`${cls} hover:border-line-2`}>{inner}</Link> : <a href={i.href} target="_blank" rel="noopener noreferrer" className={`${cls} hover:border-line-2`}>{inner}</a>
            ) : (
              <div className={cls}>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function PickList({ title, items }: { title: string; items: Pick[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-fog">{title}</p>
      <ul className="divide-y divide-line rounded-xl border border-line bg-ink">
        {items.map((p) => (
          <li key={p.url}>
            <a href={p.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 px-3 py-2 text-sm hover:bg-ink-3/50">
              <span className="w-11 shrink-0 font-mono text-xs text-fog">{p.rating}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate group-hover:underline">{p.name}</span>
                <span className="block truncate text-[11px] text-fog">{p.reason}</span>
              </span>
              <ExternalLink size={12} className="shrink-0 text-fog" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CfCoachPanel({ c }: { c: CfCoach }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-ink-3/60 px-4 py-3 text-sm">
        <span className="flex items-center gap-2"><Target size={15} /> Practise at <span className="font-mono font-semibold">{c.target.lo}–{c.target.hi}</span></span>
        {c.nextRank && <span>Next rank: <span className="font-medium">{c.nextRank.name}</span> at {c.nextRank.at} <span className="text-fog">({c.nextRank.gap} to go)</span></span>}
        {c.medianRecent > 0 && <span className="text-fog">Median recent solve: {c.medianRecent}</span>}
      </div>

      <Insights items={c.insights} />

      {c.weakTags.length > 0 && (
        <div>
          <p className="label">Weak tags around your rating</p>
          <div className="space-y-2">
            {c.weakTags.map((t) => (
              <div key={t.tag} className="grid grid-cols-[9rem_1fr_auto] items-center gap-3 text-xs">
                {t.topic ? <Link href={`/roadmaps/competitive-programming#${t.topic}`} className="truncate hover:underline">{t.tag}</Link> : <span className="truncate">{t.tag}</span>}
                <div className="relative h-2 rounded-full bg-ink-3" title={`${Math.round(t.expectedShare * 100)}% of problems near your rating vs ${Math.round(t.userShare * 100)}% of your solves`}>
                  <div className="absolute inset-y-0 left-0 rounded-full bg-[#1f8acb]" style={{ width: `${Math.min(100, t.userShare * 200)}%` }} />
                  <div className="absolute inset-y-[-3px] w-0.5 rounded bg-paper" style={{ left: `${Math.min(100, t.expectedShare * 200)}%` }} />
                </div>
                <span className="font-mono text-fog">{Math.round(t.userShare * 100)}% / {Math.round(t.expectedShare * 100)}%</span>
              </div>
            ))}
            <p className="text-[11px] text-fog">Bar: share of your solves with this tag. Tick: how often it appears in problems near your rating.</p>
          </div>
        </div>
      )}

      <div>
        <p className="label">Today&apos;s problems</p>
        <div className="grid gap-4 lg:grid-cols-3">
          <PickList title="Warm-up (speed)" items={c.picks.warmup} />
          <PickList title="Target band (main practice)" items={c.picks.target} />
          <PickList title="Stretch" items={c.picks.stretch} />
        </div>
        <p className="mt-2 text-[11px] text-fog">Unsolved by you, solved by 300+ people, weighted toward your weak tags. The list changes daily.</p>
      </div>

      {c.upsolve.length > 0 && (
        <div>
          <p className="label">Upsolve: attempted, not accepted yet</p>
          <ul className="divide-y divide-line rounded-xl border border-line bg-ink text-sm">
            {c.upsolve.map((u) => (
              <li key={u.key}>
                <a href={u.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-3 py-2 hover:bg-ink-3/50">
                  <span className="w-11 shrink-0 font-mono text-xs text-fog">{u.rating ?? "–"}</span>
                  <span className="min-w-0 flex-1 truncate">{u.name}</span>
                  <span className="shrink-0 text-xs text-fog">{timeAgo(new Date(u.t))}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function LcCoachPanel({ c }: { c: LcCoach }) {
  return (
    <div className="space-y-4">
      {c.insights.length > 0 && <Insights items={c.insights} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="label">Least practised core topics</p>
          <ul className="space-y-1.5 text-sm">
            {c.weakTags.map((t) => (
              <li key={t.slug} className="flex items-center justify-between gap-2">
                <a href={`https://leetcode.com/problem-list/${t.slug}/`} target="_blank" rel="noopener noreferrer" className="capitalize hover:underline">{t.name}</a>
                <span className="font-mono text-xs text-fog">{t.solved} solved</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="label">Lists to work through</p>
          <ul className="space-y-1.5 text-sm">
            {c.lists.map((l) => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{l.title}</a>
                <span className="block text-xs text-fog">{l.why}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
