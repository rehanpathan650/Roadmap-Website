// Parse YouTube URLs so videos/playlists can be embedded (via youtube-nocookie) and auto-classified.
export type YouTubeRef = { video?: string; list?: string };

const ID = /^[A-Za-z0-9_-]{6,64}$/;

export function parseYouTube(raw: string): YouTubeRef | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  let video: string | undefined;
  if (host === "youtu.be") video = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") video = u.searchParams.get("v") ?? undefined;
    else {
      const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/);
      if (m) video = m[1];
    }
  } else return null;
  const list = u.searchParams.get("list") ?? undefined;
  const ref: YouTubeRef = {};
  if (video && ID.test(video)) ref.video = video;
  if (list && ID.test(list)) ref.list = list;
  return ref.video || ref.list ? ref : null;
}

export function youTubeEmbed(ref: YouTubeRef) {
  const base = "https://www.youtube-nocookie.com/embed";
  if (ref.video) return `${base}/${ref.video}${ref.list ? `?list=${ref.list}` : ""}`;
  return `${base}/videoseries?list=${ref.list}`;
}

export function youTubeThumb(ref: YouTubeRef) {
  return ref.video ? `https://i.ytimg.com/vi/${ref.video}/mqdefault.jpg` : null;
}
