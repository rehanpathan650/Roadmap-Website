import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";

/* ------------------------------------------------------------------ */
/* Platform registry                                                   */
/* ------------------------------------------------------------------ */

export const PLATFORMS = {
  codeforces: { label: "Codeforces", group: "cp", color: "#1f8acb", profile: (h: string) => `https://codeforces.com/profile/${h}`, live: true },
  leetcode: { label: "LeetCode", group: "cp", color: "#d97706", profile: (h: string) => `https://leetcode.com/u/${h}/`, live: true },
  atcoder: { label: "AtCoder", group: "cp", color: "#475569", profile: (h: string) => `https://atcoder.jp/users/${h}`, live: true },
  codechef: { label: "CodeChef", group: "cp", color: "#7c4a2d", profile: (h: string) => `https://www.codechef.com/users/${h}`, live: false },
  github: { label: "GitHub", group: "ai", color: "#24292f", profile: (h: string) => `https://github.com/${h}`, live: true },
  huggingface: { label: "Hugging Face", group: "ai", color: "#ca8a04", profile: (h: string) => `https://huggingface.co/${h}`, live: true },
  kaggle: { label: "Kaggle", group: "ai", color: "#0891b2", profile: (h: string) => `https://www.kaggle.com/${h}`, live: false },
} as const;

export type PlatformId = keyof typeof PLATFORMS;
export const platformIds = Object.keys(PLATFORMS) as PlatformId[];
export const isPlatform = (p: string): p is PlatformId => p in PLATFORMS;

/* ------------------------------------------------------------------ */
/* Snapshot shapes (stored as JSON in PlatformAccount.stats)           */
/* ------------------------------------------------------------------ */

export type RatingPoint = { t: number; rating: number; delta: number; rank: number; contest: string; url?: string };

export type CodeforcesStats = {
  kind: "codeforces";
  rating: number | null;
  maxRating: number | null;
  rank: string | null;
  maxRank: string | null;
  solved: number;
  solvedLast30: number;
  contests: number;
  history: RatingPoint[];
  byRating: { rating: number; count: number }[];
  topTags: { tag: string; count: number }[];
  recent: { name: string; rating: number | null; url: string; t: number }[];
  /** "contestId-index" of every solved problem (used to exclude them from recommendations). */
  solvedKeys: string[];
  /** Attempted but never accepted: perfect upsolve targets. */
  unsolved: { key: string; name: string; rating: number | null; url: string; t: number; tags: string[] }[];
  /** Solved count per tag (all tags). */
  tagCounts: Record<string, number>;
  /** Ratings of problems solved in the last 60 days. */
  recentRatings: number[];
};

export type LeetCodeStats = {
  kind: "leetcode";
  solved: { all: number; easy: number; medium: number; hard: number };
  totals: { all: number; easy: number; medium: number; hard: number };
  ranking: number | null;
  contestRating: number | null;
  contestsAttended: number;
  topPercentage: number | null;
  recent: { title: string; url: string; t: number }[];
  tags: { name: string; slug: string; solved: number; level: "fundamental" | "intermediate" | "advanced" }[];
};

export type AtCoderStats = { kind: "atcoder"; rating: number | null; maxRating: number | null; contests: number; accepted: number | null; history: RatingPoint[] };
export type GitHubStats = { kind: "github"; name: string | null; repos: number; followers: number; following: number };
export type HuggingFaceStats = { kind: "huggingface"; models: number; datasets: number; spaces: number };
export type PlatformStats = CodeforcesStats | LeetCodeStats | AtCoderStats | GitHubStats | HuggingFaceStats;

/* ------------------------------------------------------------------ */
/* Fetchers                                                            */
/* ------------------------------------------------------------------ */

const UA = "my-roadmaps-tracker/1.0 (personal progress dashboard)";

async function getJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
    headers: { "User-Agent": UA, Accept: "application/json", ...(init?.headers ?? {}) },
  });
  if (res.status === 404) throw new Error("Handle not found");
  if (!res.ok) throw new Error(`${new URL(url).hostname} returned ${res.status}`);
  return (await res.json()) as T;
}

type CFResp<T> = { status: "OK" | "FAILED"; result: T; comment?: string };

async function cf<T>(path: string): Promise<T> {
  const res = await fetch(`https://codeforces.com/api/${path}`, { cache: "no-store", signal: AbortSignal.timeout(15_000), headers: { "User-Agent": UA } });
  const body = (await res.json().catch(() => null)) as CFResp<T> | null;
  if (!body) throw new Error(`Codeforces returned ${res.status}`);
  if (body.status !== "OK") throw new Error(body.comment?.includes("not found") ? "Handle not found" : body.comment || "Codeforces error");
  return body.result;
}

async function fetchCodeforces(handle: string): Promise<CodeforcesStats> {
  type Info = { rating?: number; maxRating?: number; rank?: string; maxRank?: string };
  type Rating = { contestId: number; contestName: string; rank: number; ratingUpdateTimeSeconds: number; oldRating: number; newRating: number };
  type Sub = { verdict?: string; creationTimeSeconds: number; problem: { contestId?: number; index: string; name: string; rating?: number; tags: string[] } };

  const h = encodeURIComponent(handle);
  const [info] = await cf<Info[]>(`user.info?handles=${h}`);
  const [rating, subs] = await Promise.all([cf<Rating[]>(`user.rating?handle=${h}`).catch(() => [] as Rating[]), cf<Sub[]>(`user.status?handle=${h}`).catch(() => [] as Sub[])]);

  const solved = new Map<string, Sub>();
  // user.status is newest first; keep the first (most recent) AC per problem.
  for (const s of subs) {
    if (s.verdict !== "OK") continue;
    const key = `${s.problem.contestId ?? "x"}-${s.problem.index}-${s.problem.name}`;
    if (!solved.has(key)) solved.set(key, s);
  }
  const list = [...solved.values()];
  const keyOf = (s: Sub) => `${s.problem.contestId ?? "x"}-${s.problem.index}`;
  const solvedKeys = new Set(list.map(keyOf));
  const unsolved = new Map<string, Sub>();
  for (const s of subs) {
    const k = keyOf(s);
    if (s.verdict && s.verdict !== "OK" && s.verdict !== "TESTING" && !solvedKeys.has(k) && !unsolved.has(k) && s.problem.contestId) unsolved.set(k, s);
  }
  const twoMonths = Date.now() / 1000 - 60 * 86400;
  const monthAgo = Date.now() / 1000 - 30 * 86400;

  const byRating = new Map<number, number>();
  const tags = new Map<string, number>();
  for (const s of list) {
    if (s.problem.rating) byRating.set(s.problem.rating, (byRating.get(s.problem.rating) ?? 0) + 1);
    for (const t of s.problem.tags) tags.set(t, (tags.get(t) ?? 0) + 1);
  }

  return {
    kind: "codeforces",
    rating: info.rating ?? null,
    maxRating: info.maxRating ?? null,
    rank: info.rank ?? null,
    maxRank: info.maxRank ?? null,
    solved: list.length,
    solvedLast30: list.filter((s) => s.creationTimeSeconds >= monthAgo).length,
    contests: rating.length,
    history: rating.map((r) => ({
      t: r.ratingUpdateTimeSeconds * 1000,
      rating: r.newRating,
      delta: r.newRating - r.oldRating,
      rank: r.rank,
      contest: r.contestName,
      url: `https://codeforces.com/contest/${r.contestId}`,
    })),
    byRating: [...byRating].map(([rating, count]) => ({ rating, count })).sort((a, b) => a.rating - b.rating),
    topTags: [...tags].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count).slice(0, 12),
    tagCounts: Object.fromEntries(tags),
    solvedKeys: [...solvedKeys],
    recentRatings: list.filter((s) => s.creationTimeSeconds >= twoMonths && s.problem.rating).map((s) => s.problem.rating!),
    unsolved: [...unsolved.values()].slice(0, 30).map((s) => ({
      key: keyOf(s),
      name: s.problem.name,
      rating: s.problem.rating ?? null,
      url: `https://codeforces.com/problemset/problem/${s.problem.contestId}/${s.problem.index}`,
      t: s.creationTimeSeconds * 1000,
      tags: s.problem.tags,
    })),
    recent: list.slice(0, 10).map((s) => ({
      name: s.problem.name,
      rating: s.problem.rating ?? null,
      url: s.problem.contestId ? `https://codeforces.com/problemset/problem/${s.problem.contestId}/${s.problem.index}` : `https://codeforces.com/profile/${handle}`,
      t: s.creationTimeSeconds * 1000,
    })),
  };
}

async function fetchLeetCode(handle: string): Promise<LeetCodeStats> {
  const query = `query me($username: String!) {
    matchedUser(username: $username) {
      profile { ranking }
      submitStatsGlobal { acSubmissionNum { difficulty count } }
      tagProblemCounts { advanced { tagName tagSlug problemsSolved } intermediate { tagName tagSlug problemsSolved } fundamental { tagName tagSlug problemsSolved } }
    }
    allQuestionsCount { difficulty count }
    userContestRanking(username: $username) { rating attendedContestsCount topPercentage }
    recentAcSubmissionList(username: $username, limit: 10) { title titleSlug timestamp }
  }`;
  type Count = { difficulty: string; count: number };
  type Tag = { tagName: string; tagSlug: string; problemsSolved: number };
  type Resp = {
    data?: {
      matchedUser: {
        profile: { ranking: number | null };
        submitStatsGlobal: { acSubmissionNum: Count[] };
        tagProblemCounts?: { advanced: Tag[]; intermediate: Tag[]; fundamental: Tag[] } | null;
      } | null;
      allQuestionsCount: Count[];
      userContestRanking: { rating: number; attendedContestsCount: number; topPercentage: number | null } | null;
      recentAcSubmissionList: { title: string; titleSlug: string; timestamp: string }[] | null;
    };
    errors?: { message: string }[];
  };
  const body = await getJSON<Resp>("https://leetcode.com/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", Referer: "https://leetcode.com/", Origin: "https://leetcode.com" },
    body: JSON.stringify({ query, variables: { username: handle } }),
  });
  const d = body.data;
  if (!d?.matchedUser) throw new Error(body.errors?.[0]?.message?.includes("not exist") || d ? "Handle not found" : "LeetCode didn't answer");
  const pick = (arr: Count[], k: string) => arr.find((c) => c.difficulty === k)?.count ?? 0;
  const ac = d.matchedUser.submitStatsGlobal.acSubmissionNum;
  const tot = d.allQuestionsCount ?? [];
  return {
    kind: "leetcode",
    solved: { all: pick(ac, "All"), easy: pick(ac, "Easy"), medium: pick(ac, "Medium"), hard: pick(ac, "Hard") },
    totals: { all: pick(tot, "All"), easy: pick(tot, "Easy"), medium: pick(tot, "Medium"), hard: pick(tot, "Hard") },
    ranking: d.matchedUser.profile.ranking ?? null,
    contestRating: d.userContestRanking ? Math.round(d.userContestRanking.rating) : null,
    contestsAttended: d.userContestRanking?.attendedContestsCount ?? 0,
    topPercentage: d.userContestRanking?.topPercentage ?? null,
    recent: (d.recentAcSubmissionList ?? []).map((s) => ({ title: s.title, url: `https://leetcode.com/problems/${s.titleSlug}/`, t: Number(s.timestamp) * 1000 })),
    tags: (["fundamental", "intermediate", "advanced"] as const).flatMap((level) =>
      (d.matchedUser!.tagProblemCounts?.[level] ?? []).map((t) => ({ name: t.tagName, slug: t.tagSlug, solved: t.problemsSolved, level })),
    ),
  };
}

async function fetchAtCoder(handle: string): Promise<AtCoderStats> {
  type H = { IsRated: boolean; Place: number; OldRating: number; NewRating: number; ContestName: string; ContestScreenName: string; EndTime: string };
  const h = encodeURIComponent(handle);
  const [hist, ac] = await Promise.all([
    getJSON<H[]>(`https://atcoder.jp/users/${h}/history/json`),
    getJSON<{ count: number }>(`https://kenkoooo.com/atcoder/atcoder-api/v3/user/ac_rank?user=${h}`).catch(() => null),
  ]);
  const rated = hist.filter((x) => x.IsRated);
  const last = rated.at(-1);
  return {
    kind: "atcoder",
    rating: last?.NewRating ?? null,
    maxRating: rated.length ? Math.max(...rated.map((x) => x.NewRating)) : null,
    contests: rated.length,
    accepted: ac?.count ?? null,
    history: rated.map((x) => ({
      t: Date.parse(x.EndTime),
      rating: x.NewRating,
      delta: x.NewRating - x.OldRating,
      rank: x.Place,
      contest: x.ContestName,
      url: `https://atcoder.jp/contests/${x.ContestScreenName.split(".")[0]}`,
    })),
  };
}

async function fetchGitHub(handle: string): Promise<GitHubStats> {
  const u = await getJSON<{ name: string | null; public_repos: number; followers: number; following: number }>(`https://api.github.com/users/${encodeURIComponent(handle)}`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  return { kind: "github", name: u.name, repos: u.public_repos, followers: u.followers, following: u.following };
}

async function fetchHuggingFace(handle: string): Promise<HuggingFaceStats> {
  const h = encodeURIComponent(handle);
  const count = (kind: string) => getJSON<unknown[]>(`https://huggingface.co/api/${kind}?author=${h}&limit=1000`).then((a) => a.length);
  const [models, datasets, spaces] = await Promise.all([count("models"), count("datasets"), count("spaces")]);
  return { kind: "huggingface", models, datasets, spaces };
}

const FETCHERS: Partial<Record<PlatformId, (h: string) => Promise<PlatformStats>>> = {
  codeforces: fetchCodeforces,
  leetcode: fetchLeetCode,
  atcoder: fetchAtCoder,
  github: fetchGitHub,
  huggingface: fetchHuggingFace,
};

/* ------------------------------------------------------------------ */
/* Snapshot refresh                                                    */
/* ------------------------------------------------------------------ */

export const STALE_MS = 15 * 60 * 1000;

export async function refreshAccount(platform: string) {
  const acc = await db.platformAccount.findUnique({ where: { platform } });
  if (!acc || !isPlatform(acc.platform)) return null;
  const fetcher = FETCHERS[acc.platform];
  // Only proven (verified) accounts get stats pulled.
  if (!fetcher || !acc.verified) return acc;
  try {
    const stats = await fetcher(acc.handle);
    return db.platformAccount.update({ where: { id: acc.id }, data: { stats: stats as unknown as Prisma.InputJsonValue, error: null, fetchedAt: new Date() } });
  } catch (e) {
    // Keep the last good snapshot; just record the error.
    return db.platformAccount.update({ where: { id: acc.id }, data: { error: e instanceof Error ? e.message.slice(0, 200) : "Fetch failed", fetchedAt: new Date() } });
  }
}

export async function refreshStale() {
  const accounts = await db.platformAccount.findMany();
  const stale = accounts.filter((a) => a.verified && isPlatform(a.platform) && FETCHERS[a.platform] && (!a.fetchedAt || Date.now() - a.fetchedAt.getTime() > STALE_MS));
  await Promise.allSettled(stale.map((a) => refreshAccount(a.platform)));
}

export async function getAccounts() {
  const rows = await db.platformAccount.findMany({ orderBy: { createdAt: "asc" } });
  return rows
    .filter((r) => isPlatform(r.platform))
    .map((r) => ({ ...r, platform: r.platform as PlatformId, stats: (r.stats ?? null) as PlatformStats | null }));
}
export type Account = Awaited<ReturnType<typeof getAccounts>>[number];

/** Accounts to show as connected: verified ones, plus link-only profiles (CodeChef, Kaggle). */
export const isConnected = (a: Pick<Account, "verified" | "platform">) => a.verified || !PLATFORMS[a.platform].live;

/* ------------------------------------------------------------------ */
/* Upcoming contests: Codeforces, LeetCode, CodeChef                    */
/* ------------------------------------------------------------------ */

export type Contest = { site: "Codeforces" | "LeetCode" | "CodeChef"; name: string; start: number; durationMin: number; url: string };

const contestCache = { at: 0, data: [] as Contest[] };

async function cfContests(): Promise<Contest[]> {
  type C = { id: number; name: string; phase: string; startTimeSeconds?: number; durationSeconds: number };
  const body = await getJSON<CFResp<C[]>>("https://codeforces.com/api/contest.list?gym=false");
  if (body.status !== "OK") return [];
  return body.result
    .filter((c) => c.phase === "BEFORE" && c.startTimeSeconds)
    .map((c) => ({ site: "Codeforces", name: c.name, start: c.startTimeSeconds! * 1000, durationMin: Math.round(c.durationSeconds / 60), url: `https://codeforces.com/contests/${c.id}` }));
}

async function lcContests(): Promise<Contest[]> {
  type R = { data?: { upcomingContests: { title: string; titleSlug: string; startTime: number; duration: number }[] } };
  const body = await getJSON<R>("https://leetcode.com/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", Referer: "https://leetcode.com/" },
    body: JSON.stringify({ query: "{ upcomingContests { title titleSlug startTime duration } }" }),
  });
  return (body.data?.upcomingContests ?? []).map((c) => ({ site: "LeetCode", name: c.title, start: c.startTime * 1000, durationMin: Math.round(c.duration / 60), url: `https://leetcode.com/contest/${c.titleSlug}/` }));
}

async function ccContests(): Promise<Contest[]> {
  type R = { future_contests?: { contest_code: string; contest_name: string; contest_start_date_iso: string; contest_duration: string }[] };
  const body = await getJSON<R>("https://www.codechef.com/api/list/contests/all?sort_by=START&sorting_order=asc&offset=0&mode=all");
  return (body.future_contests ?? []).map((c) => ({
    site: "CodeChef",
    name: c.contest_name,
    start: Date.parse(c.contest_start_date_iso),
    durationMin: Number(c.contest_duration) || 0,
    url: `https://www.codechef.com/${encodeURIComponent(c.contest_code)}`,
  }));
}

/** Upcoming contests from all sites, cached in memory for 30 minutes. */
export async function upcomingContests(limit = 8): Promise<Contest[]> {
  if (Date.now() - contestCache.at > 30 * 60 * 1000 || !contestCache.data.length) {
    const results = await Promise.allSettled([cfContests(), lcContests(), ccContests()]);
    const all = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
    if (all.length) Object.assign(contestCache, { at: Date.now(), data: all.filter((c) => Number.isFinite(c.start)).sort((a, b) => a.start - b.start) });
  }
  return contestCache.data.filter((c) => c.start > Date.now() - 5 * 60 * 1000).slice(0, limit);
}
