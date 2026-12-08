"use client";

import Link from "next/link";
import { useMemo, useOptimistic, useRef, useTransition, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Check, ChevronDown, Circle, CircleDashed, ExternalLink, Plus } from "lucide-react";
import type { Roadmap } from "@/content/types";
import { setTopicProgress, type ProgressValue } from "@/actions/progress";
import { ProgressRing } from "./fx";
import { TopicLinks } from "./topic-links";
import { YouTubeToggle } from "./youtube-embed";
import type { TopicLinkDTO } from "@/actions/links";
import { KindBadge } from "./kind-badge";
import { cn, ink } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type Props = {
  map: Roadmap;
  initial: Record<string, ProgressValue>;
  guideCounts: Record<string, number>;
  links: Record<string, TopicLinkDTO[]>;
};

const next: Record<ProgressValue, ProgressValue> = { NONE: "IN_PROGRESS", IN_PROGRESS: "DONE", DONE: "NONE" };

export function RoadmapView({ map, initial, guideCounts, links }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [state, setState] = useState(initial);
  const [optimistic, apply] = useOptimistic(state, (s, [id, v]: [string, ProgressValue]) => ({ ...s, [id]: v }));
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const all = useMemo(() => map.stages.flatMap((s) => s.topics), [map]);
  const done = all.filter((t) => optimistic[t.id] === "DONE").length;
  const doing = all.filter((t) => optimistic[t.id] === "IN_PROGRESS").length;
  const pct = all.length ? (done / all.length) * 100 : 0;

  function cycle(topicId: string, to?: ProgressValue) {
    const value = to ?? next[optimistic[topicId] ?? "NONE"];
    startTransition(async () => {
      apply([topicId, value]);
      const res = await setTopicProgress(map.slug, topicId, value);
      if (res.ok) setState((s) => ({ ...s, [topicId]: value }));
      else setError("Couldn't save progress.");
    });
  }

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.fromTo(".timeline-fill", { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: { trigger: ".timeline", start: "top 60%", end: "bottom 60%", scrub: true } });
      gsap.utils.toArray<HTMLElement>(".stage-block").forEach((el) => {
        gsap.from(el, { opacity: 0, y: 60, duration: 1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 85%" } });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} style={{ ["--accent" as string]: map.accent }}>
      {/* Sticky progress HUD */}
      <div className="sticky top-24 z-30 mx-auto mb-10 flex max-w-6xl justify-end px-6">
        <div className="glass flex items-center gap-4 rounded-full py-2 pl-2 pr-5">
          <div className="h-2 w-36 overflow-hidden rounded-full bg-paper/10 sm:w-56">
            <motion.div className="h-full rounded-full" style={{ background: `linear-gradient(90deg, ${map.accent}, ${map.accent2})` }} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 80, damping: 18 }} />
          </div>
          <span className="font-mono text-xs text-fog">
            <span className="text-paper">{done}</span>/{all.length} done{doing ? ` · ${doing} active` : ""}
          </span>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-12 px-6 lg:grid-cols-[1fr_300px]">
        <div className="timeline relative pl-10 md:pl-16">
          <div className="absolute bottom-0 left-[11px] top-0 w-px bg-line-2 md:left-[19px]" />
          <div className="timeline-fill absolute bottom-0 left-[11px] top-0 w-px origin-top md:left-[19px]" style={{ background: `linear-gradient(${map.accent}, ${map.accent2})`, boxShadow: `0 0 12px ${map.accent}` }} />

          {map.stages.map((stage, si) => {
            const stageDone = stage.topics.filter((t) => optimistic[t.id] === "DONE").length;
            const complete = stageDone === stage.topics.length;
            return (
              <section key={stage.id} id={stage.id} className="stage-block relative mb-20 scroll-mt-40">
                <div
                  className={cn("absolute -left-10 top-1 grid size-6 place-items-center rounded-full border-2 bg-ink font-mono text-[10px] md:-left-16 md:size-10 md:text-xs", complete && "text-white")}
                  style={{ borderColor: map.accent, background: complete ? map.accent : undefined }}
                >
                  {complete ? <Check size={16} /> : String(si + 1).padStart(2, "0")}
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h2 className="font-display text-2xl md:text-3xl">{stage.title}</h2>
                  <span className="font-mono text-xs uppercase tracking-widest text-fog">~{stage.weeks} wks · {stageDone}/{stage.topics.length}</span>
                </div>
                <p className="mt-2 max-w-2xl text-fog">{stage.description}</p>

                <div className="mt-6 space-y-3">
                  {stage.topics.map((t) => (
                    <TopicRow
                      key={t.id}
                      map={map}
                      topic={t}
                      status={optimistic[t.id] ?? "NONE"}
                      guides={guideCounts[t.id] ?? 0}
                      links={links[t.id] ?? []}
                      onCycle={() => cycle(t.id)}
                      onSet={(v) => cycle(t.id, v)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-44 space-y-6">
            <div className="glass grid place-items-center rounded-3xl p-6">
              <ProgressRing value={pct} color={map.accent} label="complete" size={150} />
            </div>
            <nav className="glass rounded-3xl p-4">
              <p className="label px-2">Stages</p>
              {map.stages.map((s, i) => {
                const d = s.topics.filter((t) => optimistic[t.id] === "DONE").length;
                return (
                  <a key={s.id} href={`#${s.id}`} className="flex items-center justify-between rounded-xl px-2 py-2 text-sm text-fog transition hover:bg-paper/5 hover:text-paper">
                    <span><span className="mr-2 font-mono text-xs">{String(i + 1).padStart(2, "0")}</span>{s.title}</span>
                    <span className="font-mono text-[11px]">{d}/{s.topics.length}</span>
                  </a>
                );
              })}
            </nav>
          </div>
        </aside>
      </div>
      <AnimatePresence>
        {error && (
          <motion.button onClick={() => setError(null)} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} className="glass fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full px-5 py-3 text-sm">
            {error}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

function TopicRow({
  map,
  topic,
  status,
  guides,
  links,
  onCycle,
  onSet,
}: {
  map: Roadmap;
  topic: Roadmap["stages"][number]["topics"][number];
  status: ProgressValue;
  guides: number;
  links: TopicLinkDTO[];
  onCycle: () => void;
  onSet: (v: ProgressValue) => void;
}) {
  const [open, setOpen] = useState(false);
  const Icon = status === "DONE" ? Check : status === "IN_PROGRESS" ? CircleDashed : Circle;
  return (
    <motion.div layout id={topic.id} className={cn("scroll-mt-40 overflow-hidden rounded-2xl border transition-colors", status === "DONE" ? "border-[color:var(--accent)]/40 bg-[color:var(--accent)]/[0.05]" : "border-line bg-ink-2 hover:border-line-2")}>
      <div className="flex items-center gap-4 p-4">
        <motion.button
          whileTap={{ scale: 0.8 }}
          onClick={onCycle}
          aria-label={`Mark ${topic.title} — currently ${status.toLowerCase().replace("_", " ")}`}
          title="Click to cycle: not started → in progress → done"
          className={cn("focus-ring grid size-9 shrink-0 place-items-center rounded-full border transition-colors", status === "DONE" ? "border-transparent text-white" : "border-line-2 text-fog hover:text-paper")}
          style={{ background: status === "DONE" ? map.accent : status === "IN_PROGRESS" ? `${map.accent}22` : undefined, color: status === "IN_PROGRESS" ? ink(map.accent) : undefined }}
        >
          <Icon size={16} strokeWidth={2.5} className={status === "IN_PROGRESS" ? "animate-spin-slow" : ""} />
        </motion.button>
        <button onClick={() => setOpen((o) => !o)} className="focus-ring flex flex-1 items-center justify-between gap-4 rounded-lg text-left" aria-expanded={open}>
          <div>
            <div className={cn("font-medium", status === "DONE" && "text-fog line-through decoration-[color:var(--accent)]/60")}>
              {topic.title}
              {topic.optional && <span className="ml-2 rounded-full border border-line-2 px-2 py-0.5 align-middle font-mono text-[10px] uppercase text-fog">optional</span>}
            </div>
            <div className="mt-0.5 text-sm text-fog">{topic.description}</div>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-xs text-fog">
            <span className="hidden sm:inline">{topic.resources.length + links.length} links{guides ? ` · ${guides} guides` : ""}</span>
            <ChevronDown size={16} className={cn("transition-transform", open && "rotate-180")} />
          </div>
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
            <div className="border-t border-line px-4 pb-4 pt-3 sm:pl-17">
              <ul className="grid gap-2 sm:grid-cols-2">
                {topic.resources.map((r) => (
                  <li key={r.url + r.title} className="flex flex-wrap items-center gap-2 rounded-xl border border-line px-3 py-2.5 text-sm transition hover:border-line-2">
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="group flex min-w-0 flex-1 items-center gap-3">
                      <KindBadge kind={r.kind} />
                      <span className="flex-1">{r.title}{r.free === false && <span className="ml-1.5 text-[10px] text-fog">(paid)</span>}</span>
                      <ExternalLink size={13} className="shrink-0 text-fog opacity-0 transition group-hover:opacity-100" />
                    </a>
                    <YouTubeToggle url={r.url} title={r.title} />
                  </li>
                ))}
              </ul>
              <TopicLinks roadmapSlug={map.slug} topicId={topic.id} initial={links} />
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                {(["NONE", "IN_PROGRESS", "DONE"] as ProgressValue[]).map((v) => (
                  <button key={v} onClick={() => onSet(v)} className={cn("focus-ring rounded-full border px-3 py-1.5 transition", status === v ? "border-transparent bg-paper text-ink" : "border-line-2 text-fog hover:text-paper")}>
                    {v === "NONE" ? "Not started" : v === "IN_PROGRESS" ? "In progress" : "Done"}
                  </button>
                ))}
                <span className="flex-1" />
                <Link href={`/guides?roadmap=${map.slug}&topic=${topic.id}`} className="text-fog underline-offset-4 hover:text-paper hover:underline">My guides for this topic</Link>
                <Link href={`/guides/new?roadmap=${map.slug}&topic=${topic.id}`} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-white" style={{ background: map.accent }}>
                  <Plus size={12} /> New guide
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
