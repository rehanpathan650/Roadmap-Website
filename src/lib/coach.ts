import "server-only";
import type { CodeforcesStats, LeetCodeStats, AtCoderStats } from "./platforms";

/* ------------------------------------------------------------------ */
/* Codeforces problemset (≈2 MB) cached in memory for 6 hours           */
/* ------------------------------------------------------------------ */

type Problem = { contestId: number; index: string; name: string; rating?: number; tags: string[]; solvedCount: number };
const ps = { at: 0, data: [] as Problem[] };

async function problemset(): Promise<Problem[]> {
  if (ps.data.length && Date.now() - ps.at < 6 * 3600 * 1000) return ps.data;
  try {
    type R = { status: string; result: { problems: Omit<Problem, "solvedCount">[]; problemStatistics: { contestId: number; index: string; solvedCount: number }[] } };
    const res = await fetch("https://codeforces.com/api/problemset.problems", { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    const body = (await res.json()) as R;
    if (body.status !== "OK") return ps.data;
    const solved = new Map(body.result.problemStatistics.map((s) => [`${s.contestId}-${s.index}`, s.solvedCount]));
    ps.data = body.result.problems.map((p) => ({ ...p, solvedCount: solved.get(`${p.contestId}-${p.index}`) ?? 0 }));
    ps.at = Date.now();
  } catch {
    /* keep previous cache */
  }
  return ps.data;
}

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

export type Insight = { tone: "good" | "warn" | "info"; title: string; body: string; href?: string };
export type Pick = { name: string; url: string; rating: number; tags: string[]; reason: string; solvedCount: number };

const CF_RANKS: [number, string][] = [
  [1200, "Pupil"],
  [1400, "Specialist"],
  [1600, "Expert"],
  [1900, "Candidate Master"],
  [2100, "Master"],
  [2300, "International Master"],
  [2400, "Grandmaster"],
  [2600, "International Grandmaster"],
  [3000, "Legendary Grandmaster"],
];

// The tags that decide most Div. 2 problems, mapped to the matching topic on my CP roadmap.
const CORE_TAGS: Record<string, string> = {
  greedy: "greedy",
  math: "math-misc",
  implementation: "simulation",
  "constructive algorithms": "constructive",
  "brute force": "complete-search",
  sortings: "sorting",
  "binary search": "binary-search",
  dp: "dp-intro",
  "number theory": "number-theory",
  "data structures": "segment-tree",
  graphs: "bfs-dfs",
  "two pointers": "two-pointers",
  strings: "hashing",
  bitmasks: "bits",
  combinatorics: "combinatorics",
  trees: "trees",
  "dfs and similar": "bfs-dfs",
  dsu: "dsu",
  "shortest paths": "shortest-paths",
};

// Deterministic per-day shuffle so the list changes daily but not on every refresh.
function dailyRand(seed: string) {
  let h = 2166136261;
  for (const c of seed + new Date().toISOString().slice(0, 10)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 10_000) / 10_000;
  };
}

const round100 = (n: number) => Math.round(n / 100) * 100;
const median = (a: number[]) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};

/* ------------------------------------------------------------------ */
/* Codeforces coach                                                    */
/* ------------------------------------------------------------------ */

export type CfCoach = {
  rating: number;
  target: { lo: number; hi: number };
  nextRank: { name: string; at: number; gap: number } | null;
  trend: number; // rating change over the last 5 contests
  contests90: number;
  medianRecent: number;
  shareAtTarget: number; // % of last-60-day solves at ≥ rating+100
  weakTags: { tag: string; solved: number; expectedShare: number; userShare: number; topic?: string }[];
  insights: Insight[];
  picks: { warmup: Pick[]; target: Pick[]; stretch: Pick[] };
  upsolve: CodeforcesStats["unsolved"];
};

export async function coachCodeforces(s: CodeforcesStats, handle: string): Promise<CfCoach> {
  const solvedKeys = new Set(s.solvedKeys ?? []);
  const recentRatings = s.recentRatings ?? [];
  const tagCounts = s.tagCounts ?? Object.fromEntries(s.topTags.map((t) => [t.tag, t.count]));
  const solvedRatings = s.byRating.flatMap((b) => Array(b.count).fill(b.rating) as number[]);
  // Unrated: start from the level you already solve comfortably.
  const rating = s.rating ?? Math.max(800, round100(median(solvedRatings.length ? solvedRatings : [800])));
  const lo = Math.max(800, round100(rating) + (s.rating ? 100 : 0));
  const hi = lo + 200;

  const next = CF_RANKS.find(([at]) => at > rating);
  const last = s.history.slice(-5);
  const trend = last.reduce((n, p) => n + p.delta, 0);
  const contests90 = s.history.filter((p) => p.t > Date.now() - 90 * 86400_000).length;
  const medianRecent = median(recentRatings);
  const shareAtTarget = recentRatings.length ? Math.round((recentRatings.filter((r) => r >= rating + 100).length / recentRatings.length) * 100) : 0;

  const problems = await problemset();

  // Weak tags: how often each core tag appears in problems around my level vs. how much of my solving it represents.
  const band = problems.filter((p) => p.rating && p.rating >= rating - 200 && p.rating <= rating + 400 && p.contestId > 1000);
  const totalBand = band.length || 1;
  const totalMine = Object.entries(tagCounts).filter(([t]) => t in CORE_TAGS).reduce((n, [, c]) => n + c, 0) || 1;
  const weakTags = Object.keys(CORE_TAGS)
    .map((tag) => {
      const expectedShare = band.filter((p) => p.tags.includes(tag)).length / totalBand;
      const solved = tagCounts[tag] ?? 0;
      const userShare = solved / totalMine;
      return { tag, solved, expectedShare, userShare, topic: CORE_TAGS[tag] };
    })
    .filter((t) => t.expectedShare >= 0.05)
    .sort((a, b) => b.expectedShare - b.userShare - (a.expectedShare - a.userShare))
    .slice(0, 4);
  const weakSet = new Set(weakTags.map((t) => t.tag));

  // Recommendations: unsolved, reasonably popular, recent-ish problems; weak tags first.
  const rand = dailyRand(handle);
  const candidates = problems.filter((p) => p.rating && !solvedKeys.has(`${p.contestId}-${p.index}`) && !p.tags.includes("*special") && p.contestId > 1200 && p.solvedCount >= 300);
  const pick = (from: number, to: number, n: number, label: string): Pick[] =>
    candidates
      .filter((p) => p.rating! >= from && p.rating! <= to)
      .map((p) => {
        const weak = p.tags.filter((t) => weakSet.has(t));
        return { p, weak, score: weak.length * 2 + Math.log10(p.solvedCount) * 0.4 + p.contestId / 4000 + rand() * 2.2 };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, n)
      .map(({ p, weak }) => ({
        name: `${p.contestId}${p.index}. ${p.name}`,
        url: `https://codeforces.com/problemset/problem/${p.contestId}/${p.index}`,
        rating: p.rating!,
        tags: p.tags,
        solvedCount: p.solvedCount,
        reason: weak.length ? `${label} · trains ${weak.join(", ")}` : label,
      }));

  const picks = {
    warmup: pick(Math.max(800, round100(rating) - 100), round100(rating), 3, "Speed warm-up"),
    target: pick(lo, hi, 6, "Your target band"),
    stretch: pick(hi + 100, hi + 200, 3, "Stretch"),
  };

  const insights: Insight[] = [];
  if (next) insights.push({ tone: "info", title: `${next[0] - rating} points to ${next[1]}`, body: `Rating ${rating} → ${next[0]}. At about +30 to +50 per good round, that's roughly ${Math.max(1, Math.ceil((next[0] - rating) / 40))} strong contests.` });
  if (!s.history.length) insights.push({ tone: "warn", title: "No rated contests yet", body: "Your rating only moves in rated rounds. Start with Div. 4 / Div. 3 or Educational rounds; being unrated, you'll gain fast.", href: "https://codeforces.com/contests" });
  else if (contests90 < 4) insights.push({ tone: "warn", title: `Only ${contests90} contests in 90 days`, body: "Rating is a contest skill. Aim for at least 1 rated round a week, plus a virtual contest when there isn't one.", href: "/roadmaps/competitive-programming#contest-craft" });
  else insights.push({ tone: "good", title: `${contests90} contests in 90 days`, body: "Good contest rhythm. Keep upsolving the first problem you couldn't do in each one." });
  if (s.history.length >= 3) insights.push(trend >= 0 ? { tone: "good", title: `+${trend} over the last ${last.length} rounds`, body: "Trending up. Keep the same routine and raise the practice band slowly." } : { tone: "warn", title: `${trend} over the last ${last.length} rounds`, body: "A dip. Usually that means speed on the A/B problems or one missing topic. Check the weak tags below and do timed warm-ups." });
  if (recentRatings.length >= 5 && shareAtTarget < 40) insights.push({ tone: "warn", title: `Only ${shareAtTarget}% of recent solves are above your rating`, body: `Median recent solve: ${medianRecent}. Most growth comes from problems ${lo}–${hi}: hard enough that you need 30–60 minutes, easy enough that you finish.` });
  else if (recentRatings.length >= 5) insights.push({ tone: "good", title: `${shareAtTarget}% of recent solves are at ${rating + 100}+`, body: "You're practising at the right difficulty." });
  if (s.solvedLast30 < 20) insights.push({ tone: "warn", title: `${s.solvedLast30} problems solved in 30 days`, body: "Volume matters: aim for 2–4 problems a day in your target band (40–80 a month)." });
  if (weakTags.length) insights.push({ tone: "info", title: `Weak spots: ${weakTags.map((t) => t.tag).join(", ")}`, body: "These show up a lot around your rating but are a small part of what you solve. The picks below lean on them.", href: weakTags[0].topic ? `/roadmaps/competitive-programming#${weakTags[0].topic}` : undefined });
  if ((s.unsolved ?? []).length) insights.push({ tone: "info", title: `${s.unsolved.length} attempted problems never accepted`, body: "Upsolving is the highest-value practice: you already understand the statement. Read the editorial after 45 minutes stuck." });

  return {
    rating,
    target: { lo, hi },
    nextRank: next ? { name: next[1], at: next[0], gap: next[0] - rating } : null,
    trend,
    contests90,
    medianRecent,
    shareAtTarget,
    weakTags,
    insights,
    picks,
    upsolve: (s.unsolved ?? []).filter((u) => !u.rating || u.rating <= rating + 500).slice(0, 6),
  };
}

/* ------------------------------------------------------------------ */
/* LeetCode coach                                                      */
/* ------------------------------------------------------------------ */

// Core interview/contest tags and the share of practice they deserve.
const LC_CORE = ["array", "hash-table", "two-pointers", "sliding-window", "binary-search", "stack", "monotonic-stack", "linked-list", "tree", "graph", "depth-first-search", "breadth-first-search", "dynamic-programming", "greedy", "backtracking", "bit-manipulation", "union-find", "trie"];

export type LcCoach = { insights: Insight[]; weakTags: { name: string; slug: string; solved: number }[]; lists: { title: string; url: string; why: string }[] };

export function coachLeetCode(s: LeetCodeStats): LcCoach {
  const insights: Insight[] = [];
  const { easy, medium, hard, all } = s.solved;
  const medShare = all ? Math.round((medium / all) * 100) : 0;
  if (all < 100) insights.push({ tone: "info", title: `${all} solved: build the base`, body: "Finish a pattern list (LeetCode 75 / NeetCode 150) before random problems. Patterns beat volume." });
  if (medShare < 55 && all >= 50) insights.push({ tone: "warn", title: `Mediums are ${medShare}% of your solves`, body: "Contest rating and interviews are decided by mediums. Make 60–70% of daily practice medium." });
  if (hard < Math.max(10, medium / 8) && medium >= 80) insights.push({ tone: "warn", title: `${hard} hards solved`, body: "Add 2 hards a week (DP, graphs, monotonic stack) to break past ~1800 contest rating." });
  if (!s.contestsAttended) insights.push({ tone: "warn", title: "No contests yet", body: "Join the Weekly (Sunday) and Biweekly (Saturday) contests. Solving Q1–Q2 fast gets you to ~1600." , href: "https://leetcode.com/contest/" });
  else if (s.contestRating) insights.push({ tone: "info", title: `Contest rating ${s.contestRating}`, body: s.contestRating < 1600 ? "Target: solve Q1 + Q2 in under 25 minutes every contest." : s.contestRating < 1900 ? "Target: consistently solve Q3. That's where Knight (≈1850) comes from." : "Target: Q3 fast + partial Q4. Guardian is ~2200." });
  if (easy > medium * 1.5 && all > 60) insights.push({ tone: "warn", title: "Lots of easies", body: "Easies feel productive but rarely teach new patterns. Move up." });

  const bySlug = new Map((s.tags ?? []).map((t) => [t.slug, t]));
  // Only judge tags LeetCode actually reported, so a missing tag isn't mistaken for zero solves.
  const weakTags = LC_CORE.filter((slug) => !bySlug.size || bySlug.has(slug))
    .map((slug) => bySlug.get(slug) ?? { name: slug.replace(/-/g, " "), slug, solved: 0 })
    .sort((a, b) => a.solved - b.solved)
    .slice(0, 5)
    .map((t) => ({ name: t.name, slug: t.slug, solved: t.solved }));

  const lists = [
    all < 150 ? { title: "LeetCode 75", url: "https://leetcode.com/studyplan/leetcode-75/", why: "Core patterns, beginner-friendly" } : null,
    { title: "NeetCode 150 (with videos)", url: "https://neetcode.io/practice", why: "Pattern-ordered; each problem has a video walkthrough" },
    medium >= 150 ? { title: "Top Interview 150", url: "https://leetcode.com/studyplan/top-interview-150/", why: "Broader coverage once patterns are solid" } : null,
    { title: "zerotrac problem ratings", url: "https://zerotrac.github.io/leetcode_problem_rating/", why: "Contest-derived difficulty for every problem; practise at rating + 100–200" },
  ].filter(Boolean) as LcCoach["lists"];

  return { insights, weakTags, lists };
}

/* ------------------------------------------------------------------ */
/* AtCoder: point to the excellent built-in recommender               */
/* ------------------------------------------------------------------ */

export function coachAtCoder(s: AtCoderStats, handle: string): Insight[] {
  const r = s.rating ?? 0;
  const out: Insight[] = [
    { tone: "info", title: "Personal recommendations", body: "AtCoder Problems picks unsolved problems at your level (Easy / Moderate / Difficult).", href: `https://kenkoooo.com/atcoder/#/user/${encodeURIComponent(handle)}?userPageTab=Recommendation` },
  ];
  out.push(r < 400 ? { tone: "info", title: "Goal: ABC A–C in every contest", body: "Do ABC virtual contests and finish all A, B and C problems from ABC 200+." } : r < 1200 ? { tone: "info", title: "Goal: ABC D consistently", body: "Green to cyan is about D problems: brute force with pruning, BFS, simple DP, binary search." } : { tone: "info", title: "Goal: ABC E/F and ARC B", body: "Practise E/F from recent ABCs and ARC B; they're DP, segment trees and math." });
  return out;
}
