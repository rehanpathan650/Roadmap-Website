"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, CheckCircle2, Copy, ExternalLink, Info, Loader2, ShieldCheck, X } from "lucide-react";
import { cancelConnect, startConnect, verifyConnect, type ConnectResult } from "@/actions/accounts";
import { parseProfileInput } from "@/lib/profile-input";

export type PlatformOption = { id: string; label: string; live: boolean; example: string };
export type PendingItem = { platform: string; label: string; handle: string; code: string; expiresAt: number; replaces?: string; steps: string[]; link: { label: string; url: string } };

type Toast = { id: number; tone: "success" | "error" | "info"; text: string };

export function ConnectAccount({ platforms, pending }: { platforms: PlatformOption[]; pending: PendingItem[] }) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [platform, setPlatform] = useState("");
  const [busy, start] = useTransition();
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = (tone: Toast["tone"], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, tone, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 9000 : 6000);
  };

  // Live detection while typing / pasting.
  const parsed = useMemo(() => (input.trim() ? parseProfileInput(input, platform || null) : null), [input, platform]);
  const detected = parsed?.ok && parsed.platform && input.includes("/") ? parsed.platform : null;
  const effectivePlatform = detected ?? platform;
  const label = (id: string) => platforms.find((p) => p.id === id)?.label ?? id;
  const placeholder = platforms.find((p) => p.id === effectivePlatform)?.example ?? "https://codeforces.com/profile/your_handle  or  your_handle";

  function handle(res: ConnectResult) {
    if (res.kind === "error") toast("error", res.message);
    else {
      toast(res.kind === "connected" ? "success" : "info", res.message);
      setInput("");
      router.refresh();
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!parsed) return toast("error", "Paste your profile link or type your handle.");
    if (!parsed.ok) return toast("error", parsed.error);
    if (!effectivePlatform) return toast("error", "Pick the platform, or paste the full profile link.");
    start(async () => handle(await startConnect(input, effectivePlatform)));
  }

  return (
    <div>
      <form onSubmit={submit} className="flex flex-col gap-3 md:flex-row md:items-end">
        <label className="md:w-48">
          <span className="label">Platform</span>
          <select value={effectivePlatform} onChange={(e) => setPlatform(e.target.value)} disabled={!!detected} className="input disabled:opacity-70">
            <option value="">Auto-detect from link</option>
            {platforms.map((p) => <option key={p.id} value={p.id}>{p.label}{p.live ? "" : " (link only)"}</option>)}
          </select>
        </label>
        <label className="flex-1">
          <span className="label">Profile link or handle</span>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={placeholder}
            className="input"
            autoComplete="off"
            spellCheck={false}
            maxLength={300}
            aria-describedby="connect-hint"
          />
        </label>
        <button disabled={busy} className="focus-ring flex h-[46px] items-center justify-center gap-2 rounded-xl bg-paper px-6 text-sm font-medium text-ink disabled:opacity-50">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />} {busy ? "Checking…" : "Connect"}
        </button>
      </form>
      <p id="connect-hint" className="mt-2 min-h-5 text-xs" aria-live="polite">
        {parsed && !parsed.ok && <span className="text-red-600">{parsed.error}</span>}
        {parsed?.ok && (parsed.platform || platform) && (
          <span className="text-fog">
            Will connect <span className="text-paper">{label(parsed.platform ?? platform)}</span> · <span className="font-mono text-paper">@{parsed.handle}</span>
            {platforms.find((p) => p.id === (parsed.platform ?? platform))?.live ? " after you prove it's yours." : " as a profile link."}
          </span>
        )}
        {parsed?.ok && !parsed.platform && !platform && <span className="text-amber-700">Handle detected. Pick the platform, or paste the full profile link.</span>}
      </p>

      {pending.length > 0 && (
        <div className="mt-4 space-y-3">
          {pending.map((p) => <PendingCard key={p.platform} item={p} onResult={handle} onCancel={() => start(async () => { await cancelConnect(p.platform); toast("info", `Cancelled connecting ${p.label}.`); router.refresh(); })} />)}
        </div>
      )}

      {/* Toasts */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => {
            const Icon = t.tone === "success" ? CheckCircle2 : t.tone === "error" ? AlertCircle : Info;
            const color = t.tone === "success" ? "#15803d" : t.tone === "error" ? "#dc2626" : "#1d4ed8";
            return (
              <motion.div
                key={t.id}
                initial={{ y: 24, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 12, opacity: 0 }}
                className="pointer-events-auto flex max-w-lg items-start gap-2.5 rounded-xl border border-line bg-ink-2 px-4 py-3 text-sm shadow-lg"
                style={{ borderLeft: `3px solid ${color}` }}
              >
                <Icon size={16} className="mt-0.5 shrink-0" style={{ color }} />
                <span className="flex-1">{t.text}</span>
                <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="text-fog hover:text-paper" aria-label="Dismiss"><X size={14} /></button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}

function PendingCard({ item, onResult, onCancel }: { item: PendingItem; onResult: (r: ConnectResult) => void; onCancel: () => void }) {
  const [busy, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const [left, setLeft] = useState(() => item.expiresAt - Date.now());

  useEffect(() => {
    const id = setInterval(() => setLeft(item.expiresAt - Date.now()), 1000);
    return () => clearInterval(id);
  }, [item.expiresAt]);

  const mins = Math.max(0, Math.floor(left / 60000));
  const secs = Math.max(0, Math.floor((left % 60000) / 1000));

  return (
    <div className="rounded-xl border border-[#1d4ed8]/30 bg-[#1d4ed8]/[0.04] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <ShieldCheck size={16} className="text-[#1d4ed8]" />
        <p className="flex-1 text-sm font-medium">
          Verify {item.label} <span className="font-mono">@{item.handle}</span>
          {item.replaces && <span className="font-normal text-fog"> (replaces @{item.replaces} once verified)</span>}
        </p>
        <span className={`font-mono text-xs ${left <= 0 ? "text-red-600" : "text-fog"}`}>{left > 0 ? `${mins}:${String(secs).padStart(2, "0")} left` : "expired"}</span>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <code className="rounded-lg border border-line-2 bg-ink-2 px-3 py-1.5 font-mono text-sm">{item.code}</code>
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(item.code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
          className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-fog hover:text-paper"
        >
          <Copy size={12} /> {copied ? "Copied" : "Copy"}
        </button>
      </div>

      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
        {item.steps.map((s) => <li key={s}>{s}</li>)}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a href={item.link.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-line-2 px-3 py-1.5 text-xs hover:border-paper">
          {item.link.label} <ExternalLink size={11} />
        </a>
        <button
          type="button"
          disabled={busy || left <= 0}
          onClick={() => start(async () => onResult(await verifyConnect(item.platform)))}
          className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-paper px-4 py-1.5 text-xs font-medium text-ink disabled:opacity-50"
        >
          {busy ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />} {busy ? "Checking…" : "Verify"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-full px-3 py-1.5 text-xs text-fog hover:text-paper">Cancel</button>
      </div>
    </div>
  );
}
