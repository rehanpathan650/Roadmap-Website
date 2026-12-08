import { db } from "@/lib/db";
import { findTopic, getRoadmap, roadmaps } from "@/content";
import { GuideEditor } from "@/components/guide-editor";
import { editorRoadmaps } from "@/components/editor-data";

export const metadata = { title: "Write a guide" };

export default async function NewGuidePage({ searchParams }: PageProps<"/guides/new">) {
  const sp = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 80) : "");
  const map = getRoadmap(str(sp.roadmap)) ?? roadmaps[0];
  const topicId = findTopic(map, str(sp.topic)) ? str(sp.topic) : "";
  const parent = str(sp.parent) ? await db.guide.findUnique({ where: { id: str(sp.parent) }, select: { id: true, title: true } }) : null;

  return (
    <div className="mx-auto max-w-6xl px-6 pt-36">
      <p className="label">New mini roadmap</p>
      <GuideEditor
        roadmaps={editorRoadmaps()}
        initial={{
          title: "",
          summary: "",
          content: "",
          roadmapSlug: map.slug,
          topicId,
          parentId: parent?.id ?? "",
          parentTitle: parent?.title,
          level: "Beginner",
          tags: [],
          resources: [{ kind: "VIDEO", title: "", url: "", note: "", free: true }],
          attachments: [],
        }}
      />
    </div>
  );
}
