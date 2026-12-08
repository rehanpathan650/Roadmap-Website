import { ai } from "./ai";
import { cp } from "./cp";
import type { Roadmap } from "./types";

export const roadmaps: Roadmap[] = [ai, cp];

export const getRoadmap = (slug: string) => roadmaps.find((m) => m.slug === slug);

export const topicCount = (m: Roadmap) => m.stages.reduce((n, s) => n + s.topics.length, 0);

export const totalWeeks = (m: Roadmap) => m.stages.reduce((n, s) => n + s.weeks, 0);

export function findTopic(m: Roadmap, topicId: string) {
  for (const s of m.stages) {
    const t = s.topics.find((t) => t.id === topicId);
    if (t) return { stage: s, topic: t };
  }
  return null;
}

export type { Roadmap, Stage, Topic, Res } from "./types";
