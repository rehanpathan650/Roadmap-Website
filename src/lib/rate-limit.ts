import "server-only";
import { headers } from "next/headers";
import { redis } from "./redis";

const memory = new Map<string, { count: number; reset: number }>();

/**
 * Fixed-window rate limiter. Uses Redis when available so limits hold across
 * every app replica; falls back to per-process memory for local dev.
 */
export async function rateLimit(key: string, limit: number, windowSec: number) {
  const k = `rl:${key}`;
  if (redis && redis.status === "ready") {
    try {
      const count = await redis.incr(k);
      if (count === 1) await redis.expire(k, windowSec);
      return { ok: count <= limit, remaining: Math.max(0, limit - count) };
    } catch {
      /* fall through to memory */
    }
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
  // Trust the first hop set by our reverse proxy (nginx in docker-compose).
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "local").trim();
}
