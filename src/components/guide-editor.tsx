"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AnimatePresence, motion, Reorder } from "motion/react";
import { GripVertical, Loader2, Paperclip, Plus, Trash2, UploadCloud, X } from "lucide-react";
import { createGuide, removeAttachment, updateGuide, type GuideInput } from "@/actions/guides";
import { KindBadge } from "./kind-badge";
import { formatBytes, cn } from "@/lib/utils";

const KINDS = ["VIDEO", "PLAYLIST", "BOOK", "COURSE", "ARTICLE", "DOCS", "REPO", "TOOL", "LINK"] as const;

type RoadmapOpt = { slug: string; title: string; accent: string; topics: { id: string; title: string; stage: string }[] };
type Res = { key: string; kind: string; title: string; url: string; note: string; free: boolean };
type Att = { id: string; filename: string; size: number };

export type EditorInitial = {
  id?: string;
  title: string;
  summary: string;
  content: string;
  roadmapSlug: string;
  topicId: string;
  parentId: string;
  parentTitle?: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  tags: string[];
  resources: Omit<Res, "key">[];
  attachments: Att[];
};

let k = 0;
const key = () => `r${++k}${Date.now()}`;

export function GuideEditor({ roadmaps, initial }: { roadmaps: RoadmapOpt[]; initial: EditorInitial }) {
  const router = useRouter();
  const [f, setF] = useState({ ...initial });
  const [resources, setResources] = useState<Res[]>(initial.resources.map((r) => ({ ...r, key: key() })));
  const [attachments, setAttachments] = useState<Att[]>(initial.attachments);
  const [tagInput, setTagInput] = useState("");
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const map = roadmaps.find((m) => m.slug === f.roadmapSlug) ?? roadmaps[0];
  const accent = map.accent;
  const set = <K extends keyof EditorInitial>(k: K, v: EditorInitial[K]) => setF((s) => ({ ...s, [k]: v }));
  const stages = useMemo(() => [...new Set(map.topics.map((t) => t.stage))], [map]);

  function addTag(raw: string) {
    const t = raw.trim().toLowerCase().replace(/[^a-z0-9+#.-]/g, "").slice(0, 24);
    if (t && !f.tags.includes(t) && f.tags.length < 8) set("tags", [...f.tags, t]);
    setTagInput("");
  }

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setError(null);
    for (const file of Array.from(files).slice(0, 5)) {
      if (file.size > 10 * 1024 * 1024) {
        setError(`${file.name} is larger than 10 MB`);
        continue;
      }
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setAttachments((a) => [...a, data]);
      else setError(data.error ?? "Upload failed");
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  function submit() {
    setError(null);
    const input: GuideInput = {
      title: f.title,
      summary: f.summary,
      content: f.content,
      roadmapSlug: f.roadmapSlug,
      topicId: f.topicId || undefined,
      parentId: f.parentId || undefined,
      level: f.level,
      tags: f.tags,
      resources: resources.filter((r) => r.title.trim() || r.url.trim()).map(({ kind, title, url, note, free }) => ({ kind, title, url, note, free })),
      attachmentIds: attachments.map((a) => a.id),
    };
    start(async () => {
      const r = initial.id ? await updateGuide(initial.id, input) : await createGuide(input);
      if (r.ok) router.push(`/guides/${r.slug}`);
      else setError(r.error);
    });
  }

  return (
    <div style={{ ["--accent" as string]: accent }} className="grid gap-10 lg:grid-cols-[1fr_320px]">
      <div className="space-y-8">
        {f.parentId && (
          <div className="flex items-center justify-between rounded-2xl border border-line-2 px-4 py-3 text-sm">
            <span className="text-fog">Sub-guide of <span className="text-paper">{f.parentTitle ?? "parent guide"}</span></span>
            <button onClick={() => set("parentId", "")} className="text-fog hover:text-paper"><X size={14} /></button>
          </div>
        )}
        <input
          value={f.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder="Guide title"
          maxLength={140}
          className="w-full bg-transparent font-display text-3xl leading-tight outline-none placeholder:text-paper/25 md:text-4xl"
        />
        <div>
          <label className="label" htmlFor="summary">Summary</label>
          <textarea id="summary" className="input resize-none" rows={2} maxLength={400} value={f.summary} onChange={(e) => set("summary", e.target.value)} placeholder="One or two sentences — what will readers get out of this?" />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="label mb-0">Content · Markdown</span>
            <div className="flex rounded-full border border-line-2 p-0.5 text-xs">
              {(["write", "preview"] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)} className={cn("relative rounded-full px-3 py-1 capitalize", tab === t ? "text-ink" : "text-fog")}>
                  {tab === t && <motion.span layoutId="tab" className="absolute inset-0 rounded-full bg-paper" />}
                  <span className="relative">{t}</span>
                </button>
              ))}
            </div>
          </div>
          {tab === "write" ? (
            <textarea
              className="input min-h-[420px] font-mono text-sm leading-relaxed"
              value={f.content}
              maxLength={60000}
              onChange={(e) => set("content", e.target.value)}
              placeholder={"## Why this matters\n\nWrite your mini-roadmap here. Use headings, lists, code blocks, > quotes and tables.\n\n## Step 1 — …"}
            />
          ) : (
            <div className="prose-hub min-h-[420px] rounded-xl border border-line-2 p-6">
              {f.content ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{f.content}</ReactMarkdown> : <p className="text-fog">Nothing to preview yet.</p>}
            </div>
          )}
        </div>

        {/* Resources */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="label mb-0">Resources · videos, books, playlists, links</span>
            <span className="font-mono text-[11px] text-fog">{resources.length}/50</span>
          </div>
          <Reorder.Group axis="y" values={resources} onReorder={setResources} className="space-y-3">
            <AnimatePresence initial={false}>
              {resources.map((r) => (
                <Reorder.Item key={r.key} value={r} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="rounded-2xl border border-line bg-ink-2 p-3">
                  <div className="flex items-start gap-2">
                    <GripVertical size={16} className="mt-3 shrink-0 cursor-grab text-fog" />
                    <div className="grid flex-1 gap-2 md:grid-cols-[130px_1fr_1fr]">
                      <select className="input" value={r.kind} onChange={(e) => setResources((rs) => rs.map((x) => (x.key === r.key ? { ...x, kind: e.target.value } : x)))}>
                        {KINDS.map((k) => <option key={k} value={k}>{k[0] + k.slice(1).toLowerCase()}</option>)}
                      </select>
                      <input className="input" placeholder="Title" maxLength={160} value={r.title} onChange={(e) => setResources((rs) => rs.map((x) => (x.key === r.key ? { ...x, title: e.target.value } : x)))} />
                      <input className="input" placeholder="https://…" maxLength={2048} value={r.url} onChange={(e) => setResources((rs) => rs.map((x) => (x.key === r.key ? { ...x, url: e.target.value } : x)))} />
                      <input className="input md:col-span-2" placeholder="Note (optional) — why it's good, which chapters…" maxLength={300} value={r.note} onChange={(e) => setResources((rs) => rs.map((x) => (x.key === r.key ? { ...x, note: e.target.value } : x)))} />
                      <label className="flex items-center gap-2 px-1 text-sm text-fog">
                        <input type="checkbox" checked={r.free} onChange={(e) => setResources((rs) => rs.map((x) => (x.key === r.key ? { ...x, free: e.target.checked } : x)))} className="accent-[color:var(--accent)]" />
                        Free resource
                      </label>
                    </div>
                    <button onClick={() => setResources((rs) => rs.filter((x) => x.key !== r.key))} className="mt-2 p-1 text-fog hover:text-red-300" aria-label="Remove resource"><Trash2 size={16} /></button>
                  </div>
                </Reorder.Item>
              ))}
            </AnimatePresence>
          </Reorder.Group>
          <div className="mt-3 flex flex-wrap gap-2">
            {KINDS.map((kind) => (
              <button
                key={kind}
                disabled={resources.length >= 50}
                onClick={() => setResources((rs) => [...rs, { key: key(), kind, title: "", url: "", note: "", free: true }])}
                className="flex items-center gap-1.5 rounded-full border border-line-2 py-1 pl-1 pr-3 text-xs text-fog transition hover:border-[color:var(--accent)] hover:text-paper"
              >
                <KindBadge kind={kind} /> <Plus size={11} />{kind[0] + kind.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Files */}
        <div>
          <span className="label">Files · PDF, images, notebooks, zip (10 MB max)</span>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              upload(e.dataTransfer.files);
            }}
            className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-line-2 p-8 text-fog transition hover:border-[color:var(--accent)] hover:text-paper"
          >
            {uploading ? <Loader2 className="animate-spin" /> : <UploadCloud />}
            <span className="text-sm">{uploading ? "Uploading…" : "Drop files or click to upload"}</span>
          </button>
          <input ref={fileRef} type="file" multiple hidden accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.md,.zip,.ipynb" onChange={(e) => upload(e.target.files)} />
          {attachments.length > 0 && (
            <ul className="mt-3 space-y-2">
              {attachments.map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2 text-sm">
                  <Paperclip size={14} className="text-fog" />
                  <span className="flex-1 truncate">{a.filename}</span>
                  <span className="font-mono text-[11px] text-fog">{formatBytes(a.size)}</span>
                  <button
                    onClick={async () => {
                      const r = await removeAttachment(a.id);
                      if (r.ok) setAttachments((as) => as.filter((x) => x.id !== a.id));
                    }}
                    className="text-fog hover:text-red-300"
                    aria-label="Remove file"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Sidebar */}
      <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
        <div className="glass space-y-5 rounded-3xl p-5">
          <div>
            <label className="label" htmlFor="roadmap">Roadmap</label>
            <select id="roadmap" className="input" value={f.roadmapSlug} onChange={(e) => setF((s) => ({ ...s, roadmapSlug: e.target.value, topicId: "" }))}>
              {roadmaps.map((m) => <option key={m.slug} value={m.slug}>{m.title}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="topic">Topic (optional)</label>
            <select id="topic" className="input" value={f.topicId} onChange={(e) => set("topicId", e.target.value)}>
              <option value="">— Whole roadmap —</option>
              {stages.map((s) => (
                <optgroup key={s} label={s}>
                  {map.topics.filter((t) => t.stage === s).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <span className="label">Level</span>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-line-2 p-1">
              {(["Beginner", "Intermediate", "Advanced"] as const).map((l) => (
                <button key={l} onClick={() => set("level", l)} className={cn("rounded-lg py-1.5 text-xs transition", f.level === l ? "bg-[color:var(--accent)] text-white" : "text-fog hover:text-paper")}>{l}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="tags">Tags ({f.tags.length}/8)</label>
            <div className="input flex flex-wrap gap-1.5">
              {f.tags.map((t) => (
                <span key={t} className="flex items-center gap-1 rounded-full bg-paper/10 px-2 py-0.5 text-xs">
                  #{t}
                  <button onClick={() => set("tags", f.tags.filter((x) => x !== t))} aria-label={`Remove ${t}`}><X size={10} /></button>
                </span>
              ))}
              <input
                id="tags"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addTag(tagInput);
                  } else if (e.key === "Backspace" && !tagInput && f.tags.length) set("tags", f.tags.slice(0, -1));
                }}
                onBlur={() => tagInput && addTag(tagInput)}
                placeholder={f.tags.length ? "" : "react, hooks…"}
                className="min-w-16 flex-1 bg-transparent text-sm outline-none"
              />
            </div>
          </div>
        </div>

        <AnimatePresence>
          {error && (
            <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200">
              {error}
            </motion.p>
          )}
        </AnimatePresence>
        <button
          onClick={submit}
          disabled={pending || uploading}
          className="focus-ring flex w-full items-center justify-center gap-2 rounded-full bg-[color:var(--accent)] py-4 font-medium text-white transition hover:brightness-110 disabled:opacity-50"
        >
          {pending && <Loader2 size={16} className="animate-spin" />}
          {initial.id ? "Save changes" : "Publish guide"}
        </button>
      </aside>
    </div>
  );
}
