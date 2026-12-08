import { roadmaps } from "@/content";

/** Slim roadmap payload for the client-side editor. */
export const editorRoadmaps = () =>
  roadmaps.map((m) => ({
    slug: m.slug,
    title: m.title,
    accent: m.accent,
    topics: m.stages.flatMap((s) => s.topics.map((t) => ({ id: t.id, title: t.title, stage: s.title }))),
  }));
