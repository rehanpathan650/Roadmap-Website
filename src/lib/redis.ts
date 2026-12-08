import "server-only";
import Redis from "ioredis";

// Shared Redis connection (rate limiting, counters). Optional: falls back to in-memory when REDIS_URL is unset.
const g = globalThis as unknown as { redis?: Redis | null };

function create(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  const client = new Redis(url, { maxRetriesPerRequest: 2, enableOfflineQueue: false, lazyConnect: false });
  client.on("error", (e) => {
    if (process.env.NODE_ENV !== "test") console.error("[redis]", e.message);
  });
  return client;
}

export const redis: Redis | null = g.redis !== undefined ? g.redis : (g.redis = create());
