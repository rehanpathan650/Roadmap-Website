import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { GuideEditor } from "@/components/guide-editor";
import { editorRoadmaps } from "@/components/editor-data";

export const metadata = { title: "Edit guide" };

export default async function EditGuidePage({ params }: PageProps<"/guides/[slug]/edit">) {
  const { slug } = await params;
  const g = await db.guide.findUnique({
    where: { slug },
    include: { resources: { orderBy: { position: "asc" } }, attachments: { select: { id: true, filename: true, size: true } }, parent: { select: { title: true } } },
  });
  if (!g) notFound();

  return (
    <div className="mx-auto max-w-6xl px-6 pt-36">
      <p className="label">Editing</p>
      <GuideEditor
        roadmaps={editorRoadmaps()}
        initial={{
          id: g.id,
          title: g.title,
          summary: g.summary,
          content: g.content,
          roadmapSlug: g.roadmapSlug,
          topicId: g.topicId ?? "",
          parentId: g.parentId ?? "",
          parentTitle: g.parent?.title,
          level: g.level as "Beginner" | "Intermediate" | "Advanced",
          tags: g.tags,
          resources: g.resources.map((r) => ({ kind: r.kind, title: r.title, url: r.url, note: r.note ?? "", free: r.free })),
          attachments: g.attachments,
        }}
      />
    </div>
  );
}
