import "server-only";
import { PrismaClient } from "@prisma/client";

// Reuse a single client per process (avoids exhausting connections in dev/hot reload).
const g = globalThis as unknown as { prisma?: PrismaClient };

// Vercel's Neon integration may add its variables with a prefix (e.g. POSTGRES_PASSWORD_DATABASE_URL).
const url = process.env.DATABASE_URL || process.env.POSTGRES_PASSWORD_DATABASE_URL;

export const db =
  g.prisma ??
  new PrismaClient({
    ...(url ? { datasourceUrl: url } : {}),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") g.prisma = db;
