import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isOwner } from "@/lib/auth";
import { readStored } from "@/lib/storage";

const INLINE = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif"]);

export async function GET(_: Request, ctx: RouteContext<"/api/files/[id]">) {
  if (!(await isOwner())) return new NextResponse("Not found", { status: 404 });
  const { id } = await ctx.params;
  const att = await db.attachment.findUnique({ where: { id }, select: { key: true, filename: true, mimeType: true, guideId: true } });
  // Only files attached to a guide are served (orphans from abandoned drafts are not).
  if (!att || !att.guideId) return new NextResponse("Not found", { status: 404 });

  const data = await readStored(att.key).catch(() => null);
  if (!data) return new NextResponse("Not found", { status: 404 });

  const disposition = INLINE.has(att.mimeType) ? "inline" : "attachment";
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": att.mimeType.startsWith("text/") ? `${att.mimeType}; charset=utf-8` : att.mimeType,
      "Content-Length": String(data.length),
      "Content-Disposition": `${disposition}; filename="${att.filename.replace(/"/g, "")}"`,
      "X-Content-Type-Options": "nosniff",
      // Sandbox the file so a crafted upload can never run script in our origin.
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      // Private: never let a shared cache/CDN keep a copy of an owner-only file.
      "Cache-Control": "private, max-age=3600",
    },
  });
}
