import { BadgeCheck, ExternalLink, RefreshCw, Trash2 } from "lucide-react";
import { PLATFORMS, type Account } from "@/lib/platforms";
import { refreshNow, removeAccount } from "@/actions/accounts";
import { timeAgo } from "@/lib/utils";
import { BarsChart, RatingChart } from "./rating-chart";

// Codeforces rank names → official colours (used only for the small rank chip, always with its text label).
const CF_RANK: Record<string, string> = {
  newbie: "#808080",
  pupil: "#008000",
  specialist: "#03a89e",
  expert: "#0000ff",
  "candidate master": "#aa00aa",
  master: "#ff8c00",
  "international master": "#ff8c00",
  grandmaster: "#ff0000",
  "international grandmaster": "#ff0000",
  "legendary grandmaster": "#ff0000",
};

function Stat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="rounded-xl bg-ink-3/60 px-3 py-2.5">
      <div className="text-xl font-semibold tabular-nums">{value ?? "—"}</div>
      <div className="mt-0.5 text-[11px] uppercase tracking-wider text-fog">{label}</div>
    </div>
  );
}

function Meter({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total ? Math.min(100, (value / total) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs"><span>{label}</span><span className="font-mono text-fog">{value} / {total || "?"}</span></div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink-3"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} /></div>
    </div>
  );
}

export function AccountHeader({ acc, actions = true }: { acc: Account; actions?: boolean }) {
  const p = PLATFORMS[acc.platform];
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="grid size-9 place-items-center rounded-lg text-xs font-bold text-white" style={{ background: p.color }}>{p.label.slice(0, 2).toUpperCase()}</span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-semibold leading-tight">
          {p.label}
          {acc.verified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#15803d]/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#15803d]"><BadgeCheck size={11} /> Verified</span>
          ) : (
            <span className="rounded-full bg-ink-3 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-fog">Link only</span>
          )}
        </p>
        <a href={p.profile(acc.handle)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-fog hover:text-paper">
          @{acc.handle} <ExternalLink size={11} />
        </a>
      </div>
      {actions && (
        <div className="flex items-center gap-1">
          {p.live && (
            <form action={refreshNow.bind(null, acc.platform)}>
              <button className="focus-ring rounded-full p-2 text-fog hover:bg-ink-3 hover:text-paper" title={acc.fetchedAt ? `Updated ${timeAgo(acc.fetchedAt)}. Refresh now` : "Refresh"} aria-label="Refresh stats"><RefreshCw size={14} /></button>
            </form>
          )}
          <form action={removeAccount.bind(null, acc.platform)}>
            <button className="focus-ring rounded-full p-2 text-fog hover:bg-ink-3 hover:text-red-600" title="Remove account" aria-label="Remove account"><Trash2 size={14} /></button>
          </form>
        </div>
      )}
    </div>
  );
}

export function AccountBody({ acc, full = false }: { acc: Account; full?: boolean }) {
  const s = acc.stats;
  const p = PLATFORMS[acc.platform];
  if (!p.live) return <p className="text-sm text-fog">{p.label} has no public API, so this is a quick link to your profile.</p>;
  if (!s) return <p className="text-sm text-fog">{acc.error ? `Couldn't load: ${acc.error}` : "Fetching stats…"}</p>;

  switch (s.kind) {
    case "codeforces": {
      const rankColor = s.rank ? CF_RANK[s.rank] : undefined;
      return (
        <div className="space-y-5">
          {s.rank && (
            <p className="text-sm">
              <span className="rounded-full px-2 py-0.5 text-xs font-medium capitalize" style={{ color: rankColor, background: `${rankColor}14` }}>{s.rank}</span>
              {s.maxRank && s.maxRank !== s.rank && <span className="ml-2 text-xs text-fog">max: <span className="capitalize">{s.maxRank}</span></span>}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat value={s.rating} label="Rating" />
            <Stat value={s.maxRating} label="Max rating" />
            <Stat value={s.solved} label="Solved" />
            <Stat value={s.solvedLast30} label="Solved · 30d" />
          </div>
          {s.history.length > 0 && (
            <div>
              <p className="label">Rating · {s.contests} contests</p>
              <RatingChart points={s.history} color={p.color} label="Codeforces rating" />
            </div>
          )}
          {full && s.byRating.length > 0 && (
            <div>
              <p className="label">Solved by problem rating</p>
              <BarsChart data={s.byRating.map((d) => ({ x: String(d.rating), y: d.count }))} color={p.color} label="Solved problems per difficulty rating" />
            </div>
          )}
          {full && s.topTags.length > 0 && (
            <div>
              <p className="label">Most solved tags</p>
              <div className="flex flex-wrap gap-2">
                {s.topTags.map((t) => <span key={t.tag} className="rounded-full border border-line-2 px-2.5 py-1 text-xs">{t.tag} <span className="font-mono text-fog">{t.count}</span></span>)}
              </div>
            </div>
          )}
          {full && s.recent.length > 0 && (
            <div>
              <p className="label">Recently solved</p>
              <ul className="divide-y divide-line text-sm">
                {s.recent.map((r) => (
                  <li key={r.url + r.t} className="flex items-center justify-between gap-3 py-1.5">
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="truncate hover:underline">{r.name}</a>
                    <span className="shrink-0 font-mono text-xs text-fog">{r.rating ?? "–"} · {timeAgo(new Date(r.t))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    }
    case "leetcode":
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat value={s.solved.all} label="Solved" />
            <Stat value={s.contestRating} label="Contest rating" />
            <Stat value={s.contestsAttended} label="Contests" />
            <Stat value={s.topPercentage != null ? `${s.topPercentage}%` : null} label="Top" />
          </div>
          <div className="space-y-2.5">
            <Meter label="Easy" value={s.solved.easy} total={s.totals.easy} color="#16a34a" />
            <Meter label="Medium" value={s.solved.medium} total={s.totals.medium} color="#d97706" />
            <Meter label="Hard" value={s.solved.hard} total={s.totals.hard} color="#dc2626" />
          </div>
          {full && s.recent.length > 0 && (
            <div>
              <p className="label">Recent accepted</p>
              <ul className="divide-y divide-line text-sm">
                {s.recent.map((r) => (
                  <li key={r.url + r.t} className="flex items-center justify-between gap-3 py-1.5">
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="truncate hover:underline">{r.title}</a>
                    <span className="shrink-0 font-mono text-xs text-fog">{timeAgo(new Date(r.t))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    case "atcoder":
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat value={s.rating} label="Rating" />
            <Stat value={s.maxRating} label="Max rating" />
            <Stat value={s.accepted} label="Accepted" />
            <Stat value={s.contests} label="Rated contests" />
          </div>
          {full && s.history.length > 0 && (
            <div>
              <p className="label">Rating</p>
              <RatingChart points={s.history} color={p.color} label="AtCoder rating" />
            </div>
          )}
        </div>
      );
    case "github":
      return (
        <div className="grid grid-cols-3 gap-2">
          <Stat value={s.repos} label="Public repos" />
          <Stat value={s.followers} label="Followers" />
          <Stat value={s.following} label="Following" />
        </div>
      );
    case "huggingface":
      return (
        <div className="grid grid-cols-3 gap-2">
          <Stat value={s.models} label="Models" />
          <Stat value={s.datasets} label="Datasets" />
          <Stat value={s.spaces} label="Spaces" />
        </div>
      );
  }
}
