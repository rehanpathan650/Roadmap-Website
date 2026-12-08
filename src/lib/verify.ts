import "server-only";
import { randomBytes } from "node:crypto";
import type { PlatformKey } from "./profile-input";

/**
 * Proof of ownership. Anyone can read a public profile, so connecting one requires showing
 * you control it: a one-time code placed on the profile, or (Codeforces) a deliberate
 * compilation-error submission made after verification started.
 */

export const VERIFY_TTL_MS = 30 * 60 * 1000;
export const LINK_ONLY: PlatformKey[] = ["codechef", "kaggle"];

const UA = { "User-Agent": "my-roadmaps-tracker/1.0 (personal progress dashboard)" };

export function newCode() {
  // Short, unambiguous, easy to type: rm-7k3p9x
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  return "rm-" + Array.from(randomBytes(6), (b) => alphabet[b % alphabet.length]).join("");
}

export type Instructions = { steps: string[]; link: { label: string; url: string } };

export function instructionsFor(platform: PlatformKey, handle: string, code: string): Instructions {
  switch (platform) {
    case "codeforces":
      return {
        steps: [
          `Log in to Codeforces as ${handle}.`,
          `Open problem 4A (Watermelon) and submit any code that does NOT compile, for example just the text: ${code}`,
          "Wait until it shows \"Compilation error\", then press Verify here (within 30 minutes).",
        ],
        link: { label: "Open the 4A submit page", url: "https://codeforces.com/problemset/submit/4/A" },
      };
    case "leetcode":
      return {
        steps: [`Log in to LeetCode as ${handle}.`, `Edit your profile and add ${code} anywhere in the Summary (About me) field, then save.`, "Press Verify here. You can remove the code afterwards."],
        link: { label: "Open LeetCode profile settings", url: "https://leetcode.com/profile/" },
      };
    case "atcoder":
      return {
        steps: [`Log in to AtCoder as ${handle}.`, `In Settings, put ${code} in the Affiliation field and save.`, "Press Verify here. You can change it back afterwards."],
        link: { label: "Open AtCoder settings", url: "https://atcoder.jp/settings" },
      };
    case "github":
      return {
        steps: [`Log in to GitHub as ${handle}.`, `Add ${code} to your profile Bio and save.`, "Press Verify here (GitHub can take a minute to update). Remove it afterwards."],
        link: { label: "Open GitHub profile settings", url: "https://github.com/settings/profile" },
      };
    case "huggingface":
      return {
        steps: [`Log in to Hugging Face as ${handle}.`, `Add ${code} to your Full name and save.`, "Press Verify here, then change your name back."],
        link: { label: "Open Hugging Face profile settings", url: "https://huggingface.co/settings/profile" },
      };
    default:
      return { steps: [], link: { label: "", url: "" } };
  }
}

async function get(url: string, init?: RequestInit) {
  return fetch(url, { cache: "no-store", signal: AbortSignal.timeout(12_000), ...init, headers: { ...UA, ...(init?.headers ?? {}) } });
}

/** Does this handle exist on the platform? Returns an error message or null. */
export async function checkExists(platform: PlatformKey, handle: string): Promise<string | null> {
  const h = encodeURIComponent(handle);
  try {
    switch (platform) {
      case "codeforces": {
        const j = (await (await get(`https://codeforces.com/api/user.info?handles=${h}`)).json()) as { status: string; comment?: string };
        return j.status === "OK" ? null : `No Codeforces user "${handle}".`;
      }
      case "leetcode": {
        const j = await lcProfile(handle);
        return j ? null : `No LeetCode user "${handle}".`;
      }
      case "atcoder":
        return (await get(`https://atcoder.jp/users/${h}`)).ok ? null : `No AtCoder user "${handle}".`;
      case "github":
        return (await get(`https://api.github.com/users/${h}`)).ok ? null : `No GitHub user "${handle}".`;
      case "huggingface":
        return (await get(`https://huggingface.co/api/users/${h}/overview`)).ok ? null : `No Hugging Face user "${handle}".`;
      default:
        return null;
    }
  } catch {
    return `Couldn't reach ${platform} right now. Try again in a minute.`;
  }
}

async function lcProfile(handle: string) {
  const res = await get("https://leetcode.com/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", Referer: "https://leetcode.com/" },
    body: JSON.stringify({ query: "query($u: String!) { matchedUser(username: $u) { username profile { aboutMe } } }", variables: { u: handle } }),
  });
  const j = (await res.json()) as { data?: { matchedUser: { username: string; profile: { aboutMe: string | null } } | null } };
  return j.data?.matchedUser ?? null;
}

/** Returns null when ownership is proven, otherwise a message saying what wasn't found. */
export async function checkProof(platform: PlatformKey, handle: string, code: string, startedAt: Date): Promise<string | null> {
  const h = encodeURIComponent(handle);
  const has = (v: unknown) => typeof v === "string" && v.toLowerCase().includes(code.toLowerCase());
  try {
    switch (platform) {
      case "codeforces": {
        type Sub = { creationTimeSeconds: number; verdict?: string; problem: { contestId?: number; index: string } };
        const j = (await (await get(`https://codeforces.com/api/user.status?handle=${h}&from=1&count=30`)).json()) as { status: string; result?: Sub[] };
        if (j.status !== "OK") return "Codeforces didn't answer. Try again in a minute.";
        const since = startedAt.getTime() / 1000 - 60;
        const subs = (j.result ?? []).filter((s) => s.problem.contestId === 4 && s.problem.index === "A" && s.creationTimeSeconds >= since);
        if (subs.some((s) => s.verdict === "COMPILATION_ERROR")) return null;
        if (subs.some((s) => !s.verdict || s.verdict === "TESTING")) return "Your submission is still being judged. Wait a few seconds and press Verify again.";
        if (subs.length) return "Found your 4A submission, but it compiled. Submit code that does NOT compile (e.g. just the code text).";
        return "No new submission to problem 4A yet. Submit non-compiling code there, then press Verify.";
      }
      case "leetcode": {
        const u = await lcProfile(handle);
        return has(u?.profile.aboutMe) ? null : `Didn't find ${code} in your LeetCode Summary yet. Save your profile, then press Verify again.`;
      }
      case "atcoder": {
        const html = await (await get(`https://atcoder.jp/users/${h}`)).text();
        return has(html) ? null : `Didn't find ${code} in your AtCoder Affiliation yet.`;
      }
      case "github": {
        const u = (await (await get(`https://api.github.com/users/${h}`)).json()) as { bio?: string; name?: string };
        return has(u.bio) || has(u.name) ? null : `Didn't find ${code} in your GitHub bio yet. GitHub can take a minute to update.`;
      }
      case "huggingface": {
        const u = (await (await get(`https://huggingface.co/api/users/${h}/overview`)).json()) as { fullname?: string };
        return has(u.fullname) ? null : `Didn't find ${code} in your Hugging Face full name yet.`;
      }
      default:
        return "This platform can't be verified.";
    }
  } catch {
    return `Couldn't reach ${platform} right now. Try again in a minute.`;
  }
}
