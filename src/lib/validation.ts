import { z } from "zod";

const safeUrl = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((u) => /^https?:\/\//i.test(u), "Only http(s) links are allowed");

export const resourceKinds = ["ARTICLE", "VIDEO", "PLAYLIST", "BOOK", "COURSE", "DOCS", "REPO", "TOOL", "LINK"] as const;

export const resourceSchema = z.object({
  kind: z.enum(resourceKinds),
  title: z.string().trim().min(1).max(160),
  url: safeUrl,
  note: z.string().trim().max(300).optional().or(z.literal("")),
  free: z.boolean().default(true),
});

export const guideSchema = z.object({
  title: z.string().trim().min(4).max(140),
  summary: z.string().trim().min(10).max(400),
  content: z.string().trim().min(20).max(60_000),
  roadmapSlug: z.string().trim().min(1).max(40),
  topicId: z.string().trim().max(80).optional().or(z.literal("")),
  parentId: z.string().trim().max(40).optional().or(z.literal("")),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(24)).max(8),
  resources: z.array(resourceSchema).max(50),
  attachmentIds: z.array(z.string().max(40)).max(20),
});

export const platformSchema = z.object({
  platform: z.enum(["codeforces", "leetcode", "atcoder", "codechef", "github", "kaggle", "huggingface"]),
  // Handles on every supported site are letters, digits, _ . - only.
  handle: z.string().trim().min(1, "Enter a handle").max(40).regex(/^[A-Za-z0-9_.-]+$/, "Handles can only contain letters, digits, _ . -"),
});

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}
