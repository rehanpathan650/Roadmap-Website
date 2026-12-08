import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, cookieOptions, createSessionToken, sessionAge } from "@/lib/owner";

// Everything is private except the unlock page and the container health check.
const PUBLIC = new Set(["/login", "/api/health"]);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const age = sessionAge(request.cookies.get(COOKIE)?.value);
  const authed = age !== null;
  if (!authed && !PUBLIC.has(pathname)) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (authed && pathname === "/login") return NextResponse.redirect(new URL("/", request.url));

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // Animation libraries write inline style attributes; styles can't execute code.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https://i.ytimg.com",
    "font-src 'self'",
    // YouTube videos/playlists embedded in guides and topics (privacy-enhanced domain).
    "frame-src https://www.youtube-nocookie.com",
    `connect-src 'self'${isDev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    process.env.CSP_UPGRADE_INSECURE === "true" || process.env.VERCEL === "1" ? "upgrade-insecure-requests" : "",
  ]
    .filter(Boolean)
    .join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  // Sliding session: re-issue the cookie once a day while the site is in use.
  if (age !== null && age > 60 * 60 * 24) response.cookies.set(COOKIE, createSessionToken(), cookieOptions());
  return response;
}

export const config = {
  // Run on every request, prefetches included: skipping requests with a prefetch header would let anyone
  // read private pages by sending that header themselves.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
