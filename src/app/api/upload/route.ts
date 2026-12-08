import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { isOwner } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { ALLOWED, MAX_UPLOAD_BYTES, safeFilename, saveFile, sniffMime } from "@/lib/storage";

export async function POST(req: NextRequest) {
  // CSRF: only accept uploads from this site's own pages (route handlers don't get Server Action origin checks).
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: "Bad origin" }, { status: 403 });

  if (!(await isOwner())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await rateLimit(`upload:${await clientIp()}`, 60, 3600)).ok) return NextResponse.json({ error: "Upload limit reached, try later." }, { status: 429 });

  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD_BYTES + 64 * 1024) return NextResponse.json({ error: "File too large (max 10 MB)." }, { status: 413 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "File too large (max 10 MB)." }, { status: 413 });

  const buf = Buffer.from(await file.arrayBuffer());
  const mime = sniffMime(buf, file.type, file.name);
  if (!mime || !ALLOWED[mime]) return NextResponse.json({ error: "Unsupported file type. Allowed: PDF, images, txt, md, zip, ipynb." }, { status: 415 });

  const key = await saveFile(buf, mime);
  const att = await db.attachment.create({
    data: { key, filename: safeFilename(file.name), mimeType: mime, size: buf.length },
    select: { id: true, filename: true, mimeType: true, size: true },
  });
  return NextResponse.json(att, { status: 201 });
}
