import "server-only";
import { headers } from "next/headers";
import { db } from "./db";
import { redis } from "./redis";

const memory = new Map<string, { count: number; reset: number }>();

/**
 * Fixed-window rate limiter. Limits must hold across every app instance (serverless
 * functions on Vercel don't share memory), so counters live in Redis when configured,
 * otherwise in Postgres. Per-process memory is only a last resort if the database is down.
 */
export async function rateLimit(key: string, limit: number, windowSec: number) {
  const k = `rl:${key}`;
  if (redis && redis.status === "ready") {
    try {
      const count = await redis.incr(k);
      if (count === 1) await redis.expire(k, windowSec);
      return { ok: count <= limit, remaining: Math.max(0, limit - count) };
    } catch {
      /* fall through to Postgres */
    }
  }
  try {
    // One atomic statement: start a new window if the old one expired, otherwise count up.
    const rows = await db.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${k}, 1, now() + ${windowSec}::int * interval '1 second')
      ON CONFLICT ("key") DO UPDATE SET
        "count"   = CASE WHEN "RateLimit"."resetAt" < now() THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" < now() THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
      RETURNING "count"`;
    const count = Number(rows[0]?.count ?? 1);
    // Occasionally clear out expired windows so the table stays small.
    if (Math.random() < 0.02) await db.$executeRaw`DELETE FROM "RateLimit" WHERE "resetAt" < now() - interval '1 day'`;
    return { ok: count <= limit, remaining: Math.max(0, limit - count) };
  } catch {
    /* fall through to memory */
  }
  const now = Date.now();
  const entry = memory.get(k);
  if (!entry || entry.reset < now) {
    memory.set(k, { count: 1, reset: now + windowSec * 1000 });
    if (memory.size > 10_000) for (const [mk, v] of memory) if (v.reset < now) memory.delete(mk);
    return { ok: true, remaining: limit - 1 };
  }
  entry.count++;
  return { ok: entry.count <= limit, remaining: Math.max(0, limit - entry.count) };
}

export async function clientIp() {
  const h = await headers();
  // On Vercel, x-real-ip is set by the platform from the actual client connection and can't be spoofed.
  if (process.env.VERCEL === "1") return (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "unknown").trim();
  // Otherwise trust the first hop set by our reverse proxy (nginx in docker-compose).
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "local").trim();
}
