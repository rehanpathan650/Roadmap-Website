import "server-only";
import { PrismaClient } from "@prisma/client";

// Reuse a single client per process (avoids exhausting connections in dev/hot reload).
const g = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  g.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") g.prisma = db;
