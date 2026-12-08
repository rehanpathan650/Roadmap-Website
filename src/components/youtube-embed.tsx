"use client";

import { useState } from "react";
import { Play, X } from "lucide-react";
import { parseYouTube, youTubeEmbed } from "@/lib/youtube";

/** Inline "watch here" toggle for YouTube videos and playlists. Renders nothing for non-YouTube URLs. */
export function YouTubeToggle({ url, title }: { url: string; title: string }) {
  const ref = parseYouTube(url);
  const [open, setOpen] = useState(false);
  if (!ref) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="focus-ring inline-flex shrink-0 items-center gap-1 rounded-full border border-line-2 px-2 py-1 text-[11px] text-fog transition hover:text-paper"
        aria-expanded={open}
        title={open ? "Close player" : "Watch here"}
      >
        {open ? <X size={11} /> : <Play size={11} />} {open ? "Close" : "Watch"}
      </button>
      {open && (
        <div className="basis-full pt-2">
          <div className="aspect-video w-full overflow-hidden rounded-xl border border-line bg-black">
            <iframe
              src={youTubeEmbed(ref)}
              title={title}
              className="size-full"
              loading="lazy"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </>
  );
}
