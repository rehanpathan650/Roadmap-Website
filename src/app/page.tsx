import Link from "next/link";
import { after } from "next/server";
import { ArrowRight, CircleDashed, Plus } from "lucide-react";
import { coachAtCoder, coachCodeforces, coachLeetCode } from "@/lib/coach";
import { CfCoachPanel, Insights, LcCoachPanel } from "@/components/coach-panel";
import { ContestAlerts } from "@/components/contest-alerts";
import { db } from "@/lib/db";
import { findTopic, getRoadmap, roadmaps, topicCount, type Roadmap } from "@/content";
import { ProgressRing } from "@/components/fx";
import { GuideCard } from "@/components/guide-card";
import { AccountBody, AccountHeader } from "@/components/account-cards";
import { PLATFORMS, getAccounts, isConnected, refreshStale, upcomingContests } from "@/lib/platforms";
import { ink, timeAgo } from "@/lib/utils";

type Status = "IN_PROGRESS" | "DONE";

const daysAgo = (n: number) => new Date(Date.now() - n * 86400_000);

function summarize(map: Roadmap, status: Map<string, Status>) {
  const total = topicCount(map);
  let done = 0;
  let active = 0;
  for (const s of map.stages) for (const t of s.topics) {
    const v = status.get(t.id);
    if (v === "DONE") done++;
    else if (v === "IN_PROGRESS") active++;
  }
  const all = map.stages.flatMap((s) => s.topics.map((t) => ({ stage: s, topic: t })));
  const inProgress = all.filter((x) => status.get(x.topic.id) === "IN_PROGRESS").slice(0, 3);
  const nextUp = all.find((x) => !status.has(x.topic.id) && !x.topic.optional) ?? all.find((x) => !status.has(x.topic.id));
  const stage = map.stages.find((s) => s.topics.some((t) => status.get(t.id) !== "DONE" && !t.optional)) ?? map.stages.at(-1)!;
  return { total, done, active, pct: total ? (done / total) * 100 : 0, inProgress, nextUp, stage };
}

export default async function Dashboard() {
  after(refreshStale);
  const weekAgo = daysAgo(7);
  const [progress, recent, guides, accounts, contests, thisWeek] = await Promise.all([
    db.progress.findMany({ select: { roadmapSlug: true, topicId: true, status: true } }),
    db.progress.findMany({ orderBy: { updatedAt: "desc" }, take: 8 }),
    db.guide.findMany({ orderBy: { updatedAt: "desc" }, take: 3, include: { _count: { select: { resources: true, children: true } } } }),
    getAccounts().then((all) => all.filter(isConnected)),
    upcomingContests(8),
    db.progress.count({ where: { status: "DONE", updatedAt: { gte: weekAgo } } }),
  ]);

  const byMap = new Map<string, Map<string, Status>>();
  for (const p of progress) {
    if (!byMap.has(p.roadmapSlug)) byMap.set(p.roadmapSlug, new Map());
    byMap.get(p.roadmapSlug)!.set(p.topicId, p.status as Status);
  }

  const cf = accounts.find((a) => a.platform === "codeforces");
  const lc = accounts.find((a) => a.platform === "leetcode");
  const ac = accounts.find((a) => a.platform === "atcoder");
  const [cfCoach, lcCoach, acTips] = await Promise.all([
    cf?.stats?.kind === "codeforces" ? coachCodeforces(cf.stats, cf.handle) : null,
    lc?.stats?.kind === "leetcode" ? coachLeetCode(lc.stats) : null,
    ac?.stats?.kind === "atcoder" ? coachAtCoder(ac.stats, ac.handle) : null,
  ]);
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="mx-auto max-w-6xl px-6 pt-32">
      <p className="label">{today}</p>
      <h1 className="text-4xl font-semibold tracking-tight">Dashboard</h1>
      <p className="mt-2 text-fog">
        AI Engineering and Competitive Programming, in one place.{thisWeek > 0 && <> You finished <span className="text-paper">{thisWeek}</span> topic{thisWeek > 1 ? "s" : ""} in the last 7 days.</>}
      </p>

      {/* Roadmaps */}
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {roadmaps.map((m) => {
          const s = summarize(m, byMap.get(m.slug) ?? new Map());
          return (
            <section key={m.slug} className="rounded-2xl border border-line bg-ink-2 p-6" style={{ ["--accent" as string]: m.accent }}>
              <div className="flex items-start gap-5">
                <ProgressRing value={s.pct} color={m.accent} size={104} stroke={8} />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs uppercase tracking-widest" style={{ color: ink(m.accent) }}>{m.glyph} {m.short}</p>
                  <h2 className="mt-1 text-2xl font-semibold leading-tight">{m.title}</h2>
                  <p className="mt-1 text-sm text-fog">
                    {s.done}/{s.total} topics done{s.active ? ` · ${s.active} in progress` : ""}
                  </p>
                  <p className="mt-1 text-sm text-fog">Current stage: <span className="text-paper">{s.stage.title}</span></p>
                </div>
              </div>

              {/* stage bars */}
              <div className="mt-5 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${m.stages.length}, minmax(0, 1fr))` }}>
                {m.stages.map((st) => {
                  const d = st.topics.filter((t) => byMap.get(m.slug)?.get(t.id) === "DONE").length;
                  return (
                    <Link key={st.id} href={`/roadmaps/${m.slug}#${st.id}`} title={`${st.title}: ${d}/${st.topics.length}`} className="group">
                      <div className="h-2 overflow-hidden rounded-full bg-ink-3">
                        <div className="h-full rounded-full" style={{ width: `${(d / st.topics.length) * 100}%`, background: m.accent }} />
                      </div>
                    </Link>
                  );
                })}
              </div>

              <div className="mt-5 space-y-2 text-sm">
                {s.inProgress.map((x) => (
                  <Link key={x.topic.id} href={`/roadmaps/${m.slug}#${x.stage.id}`} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 hover:border-line-2">
                    <CircleDashed size={14} style={{ color: ink(m.accent) }} />
                    <span className="flex-1 truncate">{x.topic.title}</span>
                    <span className="text-xs text-fog">in progress</span>
                  </Link>
                ))}
                {s.nextUp && (
                  <Link href={`/roadmaps/${m.slug}#${s.nextUp.stage.id}`} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 hover:border-line-2">
                    <ArrowRight size={14} className="text-fog" />
                    <span className="flex-1 truncate">Next: {s.nextUp.topic.title}</span>
                    <span className="text-xs text-fog">{s.nextUp.stage.title}</span>
                  </Link>
                )}
              </div>
              <Link href={`/roadmaps/${m.slug}`} className="mt-5 inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm text-white" style={{ background: m.accent }}>
                Open roadmap <ArrowRight size={14} />
              </Link>
            </section>
          );
        })}
      </div>

      {/* Analytics + contests */}
      <div className="mt-10 grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          {cf ? (
            <section className="rounded-2xl border border-line bg-ink-2 p-6">
              <AccountHeader acc={cf} actions={false} />
              <div className="mt-4"><AccountBody acc={cf} full /></div>
              {cfCoach && (
                <div className="mt-6 border-t border-line pt-6">
                  <h2 className="mb-4 text-lg font-semibold">How to raise your rating</h2>
                  <CfCoachPanel c={cfCoach} />
                </div>
              )}
            </section>
          ) : (
            <section className="grid min-h-48 place-items-center rounded-2xl border border-line bg-ink-2 p-6 text-center">
              <div>
                <p className="text-lg font-semibold">Connect Codeforces</p>
                <p className="mt-1 text-sm text-fog">Rating curve, weak tags, and daily problem picks for your rating show up here.</p>
                <Link href="/accounts" className="mt-4 inline-flex items-center gap-1 rounded-full bg-paper px-4 py-2 text-sm text-ink"><Plus size={14} /> Add accounts</Link>
              </div>
            </section>
          )}
          {lc && (
            <section className="rounded-2xl border border-line bg-ink-2 p-6">
              <AccountHeader acc={lc} actions={false} />
              <div className="mt-4"><AccountBody acc={lc} /></div>
              {lcCoach && (
                <div className="mt-6 border-t border-line pt-6">
                  <h2 className="mb-4 text-lg font-semibold">LeetCode plan</h2>
                  <LcCoachPanel c={lcCoach} />
                </div>
              )}
            </section>
          )}
          {ac && (
            <section className="rounded-2xl border border-line bg-ink-2 p-6">
              <AccountHeader acc={ac} actions={false} />
              <div className="mt-4"><AccountBody acc={ac} full /></div>
              {acTips && <div className="mt-5"><Insights items={acTips} /></div>}
            </section>
          )}
        </div>

        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-ink-2 p-5">
            <ContestAlerts contests={contests} />
          </section>
          <section className="rounded-2xl border border-line bg-ink-2 p-5">
            <div className="flex items-center justify-between">
              <p className="label mb-0">Accounts</p>
              <Link href="/accounts" className="text-xs text-fog hover:text-paper">Manage</Link>
            </div>
            {accounts.length ? (
              <ul className="mt-3 space-y-2 text-sm">
                {accounts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2">
                    <a href={PLATFORMS[a.platform].profile(a.handle)} target="_blank" rel="noopener noreferrer" className="truncate hover:underline">{PLATFORMS[a.platform].label} · @{a.handle}</a>
                    <span className="shrink-0 font-mono text-xs text-fog">{headline(a)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-fog">Codeforces, LeetCode, AtCoder, GitHub, Hugging Face… <Link href="/accounts" className="underline">add them</Link>.</p>
            )}
          </section>
        </div>
      </div>

      {/* Activity + guides */}
      <div className="mt-10 grid gap-5 lg:grid-cols-[320px_1fr]">
        <section className="rounded-2xl border border-line bg-ink-2 p-5">
          <p className="label">Recent activity</p>
          {recent.length ? (
            <ul className="space-y-2.5 text-sm">
              {recent.map((r) => {
                const m = getRoadmap(r.roadmapSlug);
                const t = m ? findTopic(m, r.topicId) : null;
                if (!m || !t) return null;
                return (
                  <li key={r.id} className="flex items-start gap-2">
                    <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: r.status === "DONE" ? m.accent : "var(--line-strong)" }} />
                    <span className="flex-1">
                      {r.status === "DONE" ? "Finished" : "Started"} <Link href={`/roadmaps/${m.slug}#${t.stage.id}`} className="hover:underline">{t.topic.title}</Link>
                      <span className="block text-xs text-fog">{m.short} · {timeAgo(r.updatedAt)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-fog">Mark a topic as in progress or done on a roadmap and it shows up here.</p>
          )}
        </section>
        <section>
          <div className="mb-3 flex items-center justify-between">
            <p className="label mb-0">Latest guides</p>
            <Link href="/guides" className="text-xs text-fog hover:text-paper">All guides</Link>
          </div>
          {guides.length ? (
            <div className="grid gap-4 md:grid-cols-3">{guides.map((g) => <GuideCard key={g.id} guide={g} />)}</div>
          ) : (
            <p className="rounded-2xl border border-dashed border-line-2 p-6 text-sm text-fog">No guides yet. <Link href="/guides/new" className="underline">Write your first</Link>.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function headline(a: Awaited<ReturnType<typeof getAccounts>>[number]) {
  const s = a.stats;
  if (!s) return PLATFORMS[a.platform].live ? (a.error ? "error" : "…") : "link";
  switch (s.kind) {
    case "leetcode": return `${s.solved.all} solved${s.contestRating ? ` · ${s.contestRating}` : ""}`;
    case "atcoder": return `${s.rating ?? "unrated"}${s.accepted != null ? ` · ${s.accepted} AC` : ""}`;
    case "github": return `${s.repos} repos`;
    case "huggingface": return `${s.models} models · ${s.spaces} spaces`;
    case "codeforces": return `${s.rating ?? "unrated"}`;
  }
}
