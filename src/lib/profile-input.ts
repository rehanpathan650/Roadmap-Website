// Turns what you paste ("tourist", "@tourist", "https://codeforces.com/profile/tourist", "leetcode.com/u/lee215/")
// into { platform, handle }. Shared by the client (live detection) and the server (validation).

export const PLATFORM_IDS = ["codeforces", "leetcode", "atcoder", "codechef", "github", "huggingface", "kaggle"] as const;
export type PlatformKey = (typeof PLATFORM_IDS)[number];

const NAMES: Record<PlatformKey, string> = { codeforces: "Codeforces", leetcode: "LeetCode", atcoder: "AtCoder", codechef: "CodeChef", github: "GitHub", huggingface: "Hugging Face", kaggle: "Kaggle" };

const HANDLE = /^[A-Za-z0-9_.-]{1,40}$/;

// host → how to read the handle from the path segments
const HOSTS: Record<string, { platform: PlatformKey; pick: (seg: string[]) => string | undefined }> = {
  "codeforces.com": { platform: "codeforces", pick: (s) => (s[0] === "profile" || s[0] === "u" ? s[1] : s[0] === "submissions" ? s[1] : undefined) },
  "leetcode.com": { platform: "leetcode", pick: (s) => (s[0] === "u" ? s[1] : !["problems", "contest", "discuss", "studyplan", "problemset", "explore"].includes(s[0]) ? s[0] : undefined) },
  "atcoder.jp": { platform: "atcoder", pick: (s) => (s[0] === "users" ? s[1] : undefined) },
  "codechef.com": { platform: "codechef", pick: (s) => (s[0] === "users" ? s[1] : undefined) },
  "github.com": { platform: "github", pick: (s) => s[0] },
  "huggingface.co": { platform: "huggingface", pick: (s) => (!["models", "datasets", "spaces", "papers", "docs", "settings"].includes(s[0]) ? s[0] : undefined) },
  "kaggle.com": { platform: "kaggle", pick: (s) => (!["competitions", "datasets", "code", "models", "learn", "discussions"].includes(s[0]) ? s[0] : undefined) },
};

export type ParsedProfile = { ok: true; platform: PlatformKey | null; handle: string } | { ok: false; error: string };

export function parseProfileInput(raw: string, platformHint?: string | null): ParsedProfile {
  const input = raw.trim();
  if (!input) return { ok: false, error: "Paste your profile link or type your handle." };

  const looksLikeUrl = /^(https?:\/\/)?([a-z0-9-]+\.)*[a-z0-9-]+\.[a-z]{2,}(\/|$)/i.test(input);
  if (looksLikeUrl) {
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    } catch {
      return { ok: false, error: "That link doesn't look right." };
    }
    const host = url.hostname.replace(/^(www|m)\./, "");
    const site = HOSTS[host];
    // "some.name" without a slash or scheme is probably a dotted handle, not a website.
    if (!site && !/[/:]/.test(input) && HANDLE.test(input)) return { ok: true, platform: PLATFORM_IDS.includes(platformHint as PlatformKey) ? (platformHint as PlatformKey) : null, handle: input };
    if (!site) return { ok: false, error: `${host} isn't supported. Use Codeforces, LeetCode, AtCoder, CodeChef, GitHub, Hugging Face or Kaggle.` };
    const seg = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    const handle = site.pick(seg);
    if (!handle || !HANDLE.test(handle)) return { ok: false, error: `Couldn't find a username in that ${NAMES[site.platform]} link. Open your profile page and copy its address.` };
    return { ok: true, platform: site.platform, handle };
  }

  const handle = input.replace(/^@/, "");
  if (!HANDLE.test(handle)) return { ok: false, error: "Handles can only contain letters, digits, _ . - (max 40)." };
  const platform = PLATFORM_IDS.includes(platformHint as PlatformKey) ? (platformHint as PlatformKey) : null;
  return { ok: true, platform, handle };
}
