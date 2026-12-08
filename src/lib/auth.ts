import "server-only";
import { cookies } from "next/headers";
import { COOKIE, verifySessionToken } from "./owner";

/** True when the request carries a valid owner session. */
export async function isOwner() {
  return verifySessionToken((await cookies()).get(COOKIE)?.value);
}

/** Defense in depth for Server Actions and route handlers (the proxy already gates every page). */
export async function assertOwner() {
  if (!(await isOwner())) throw new Error("Unauthorized");
}
