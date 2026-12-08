"use client";

import { useState, useTransition } from "react";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { addTopicLink, removeTopicLink, type TopicLinkDTO } from "@/actions/links";
import { KindBadge } from "./kind-badge";
import { YouTubeToggle } from "./youtube-embed";

/** "My links" for a topic: paste a YouTube video/playlist (or any URL), it's saved and playable inline. */
export function TopicLinks({ roadmapSlug, topicId, initial }: { roadmapSlug: string; topicId: string; initial: TopicLinkDTO[] }) {
  const [links, setLinks] = useState(initial);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    start(async () => {
      const res = await addTopicLink(roadmapSlug, topicId, { url: url.trim(), title: title.trim() || undefined });
      if (!res.ok) return setError(res.error);
      setLinks((l) => [...l, res.link]);
      setUrl("");
      setTitle("");
      setError(null);
    });
  }

  function remove(id: string) {
    setLinks((l) => l.filter((x) => x.id !== id));
    start(async () => {
      await removeTopicLink(id);
    });
  }

  return (
    <div className="mt-4 rounded-xl border border-dashed border-line-2 p-3">
      <p className="label">My links</p>
      {links.length > 0 && (
        <ul className="mb-3 space-y-2">
          {links.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm">
              <KindBadge kind={l.kind} />
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate hover:underline">{l.title}</a>
              <YouTubeToggle url={l.url} title={l.title} />
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-fog hover:text-paper" aria-label="Open link"><ExternalLink size={13} /></a>
              <button type="button" onClick={() => remove(l.id)} className="text-fog hover:text-red-600" aria-label={`Remove ${l.title}`}><Trash2 size={13} /></button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste a YouTube video / playlist or any link" className="input py-2 text-sm" maxLength={2000} type="url" required />
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (optional)" className="input py-2 text-sm sm:w-48" maxLength={160} />
        <button disabled={pending} className="focus-ring flex shrink-0 items-center justify-center gap-1 rounded-xl bg-paper px-4 py-2 text-sm text-ink disabled:opacity-50">
          <Plus size={14} /> Add
        </button>
      </form>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
