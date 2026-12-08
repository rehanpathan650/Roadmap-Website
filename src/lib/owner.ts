import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Single-owner auth. There are no user accounts: one password (stored as a scrypt hash in
 * OWNER_PASSWORD_HASH, format "scrypt:<saltHex>:<hashHex>") unlocks the site, and a signed,
 * HttpOnly cookie keeps you logged in for a year. Set it with `npm run set-password`.
 */

export const COOKIE = "owner_session";
export const MAX_AGE = 60 * 60 * 24 * 365;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ chars). Run `npm run set-password`.");
  return s;
}

const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

export function createSessionToken() {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  // Include a fingerprint of the password hash so changing the password logs out every browser.
  const ver = createHmac("sha256", secret()).update(process.env.OWNER_PASSWORD_HASH ?? "").digest("base64url").slice(0, 10);
  const body = `${exp}.${ver}`;
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(token: string | undefined | null) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [exp, ver, mac] = parts;
  try {
    const expected = Buffer.from(sign(`${exp}.${ver}`));
    const got = Buffer.from(mac);
    if (expected.length !== got.length || !timingSafeEqual(expected, got)) return false;
    const curVer = createHmac("sha256", secret()).update(process.env.OWNER_PASSWORD_HASH ?? "").digest("base64url").slice(0, 10);
    return ver === curVer && Number(exp) > Date.now() / 1000;
  } catch {
    return false;
  }
}

export function checkPassword(password: string) {
  const stored = process.env.OWNER_PASSWORD_HASH ?? "";
  const [scheme, saltHex, hashHex] = stored.split(":");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const hash = Buffer.from(hashHex, "hex");
  const got = scryptSync(password.normalize("NFKC"), Buffer.from(saltHex, "hex"), hash.length, { N: 16384, r: 8, p: 1 });
  return timingSafeEqual(hash, got);
}

export const ownerConfigured = () => !!process.env.OWNER_PASSWORD_HASH && !!process.env.SESSION_SECRET;
