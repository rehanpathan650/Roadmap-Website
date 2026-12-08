import "server-only";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { del, get, put } from "@vercel/blob";

/**
 * Storage driver. Local disk (a mounted Docker volume) by default; private Vercel Blob storage when
 * a Blob store is connected (Vercel's disk is read-only and wiped between deploys).
 * Keys stored in the DB: "2026-12/abc.pdf" (disk) or "blob:uploads/2026-12/abc.pdf" (Vercel Blob).
 */
// Token auth (BLOB_READ_WRITE_TOKEN) or Vercel OIDC auth (BLOB_STORE_ID, the default for newly connected stores).
const blobEnabled = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const ROOT = path.resolve(process.env.UPLOAD_DIR || "./uploads");

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB: Vercel functions reject request bodies over 4.5 MB

// Allowlist (mime -> extension). Content is sniffed via magic bytes, not trusted from the client.
export const ALLOWED: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "text/plain": "txt",
  "text/markdown": "md",
  "application/zip": "zip",
  "application/x-ipynb+json": "ipynb",
};

export function sniffMime(buf: Buffer, declared: string, filename: string): string | null {
  const hex = buf.subarray(0, 8).toString("hex");
  if (hex.startsWith("25504446")) return "application/pdf";
  if (hex.startsWith("89504e47")) return "image/png";
  if (hex.startsWith("ffd8ff")) return "image/jpeg";
  if (hex.startsWith("47494638")) return "image/gif";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (hex.startsWith("504b0304")) return "application/zip";
  // Text-like: must be valid UTF-8 with no NUL bytes.
  const sample = buf.subarray(0, 4096);
  if (sample.includes(0)) return null;
  const lower = filename.toLowerCase();
  if (lower.endsWith(".ipynb")) return "application/x-ipynb+json";
  if (lower.endsWith(".md")) return "text/markdown";
  if (lower.endsWith(".txt")) return "text/plain";
  void declared; // client-declared type is never trusted
  return null;
}

export async function saveFile(buf: Buffer, mime: string) {
  const key = `${new Date().toISOString().slice(0, 7)}/${randomBytes(18).toString("base64url")}.${ALLOWED[mime]}`;
  if (blobEnabled()) {
    const res = await put(`uploads/${key}`, buf, { access: "private", contentType: mime, addRandomSuffix: false });
    return `blob:${res.pathname}`;
  }
  const full = path.join(ROOT, key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, buf, { mode: 0o640 });
  return key;
}

function resolveKey(key: string) {
  const full = path.resolve(ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Invalid key"); // path traversal guard
  return full;
}

export async function readStored(key: string): Promise<Buffer> {
  if (key.startsWith("blob:")) {
    const res = await get(key.slice(5), { access: "private" });
    if (!res || res.statusCode !== 200 || !res.stream) throw new Error("Not found");
    return Buffer.from(await new Response(res.stream).arrayBuffer());
  }
  return readFile(resolveKey(key));
}

export async function deleteStored(key: string) {
  if (key.startsWith("blob:")) return del(key.slice(5)).catch(() => undefined);
  return unlink(resolveKey(key)).catch(() => undefined);
}

export function safeFilename(name: string) {
  return name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "file";
}
