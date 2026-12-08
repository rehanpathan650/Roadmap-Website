import { ink } from "@/lib/utils";
import { BookOpen, Code2, FileText, GraduationCap, Link2, ListVideo, PlayCircle, Wrench, Library } from "lucide-react";

const MAP = {
  ARTICLE: { icon: FileText, color: "#2563eb", label: "Article" },
  VIDEO: { icon: PlayCircle, color: "#dc2626", label: "Video" },
  PLAYLIST: { icon: ListVideo, color: "#db2777", label: "Playlist" },
  BOOK: { icon: BookOpen, color: "#d97706", label: "Book" },
  COURSE: { icon: GraduationCap, color: "#16a34a", label: "Course" },
  DOCS: { icon: Library, color: "#4f46e5", label: "Docs" },
  REPO: { icon: Code2, color: "#475569", label: "Repo" },
  TOOL: { icon: Wrench, color: "#0d9488", label: "Tool" },
  LINK: { icon: Link2, color: "#64748b", label: "Link" },
} as const;

export type Kind = keyof typeof MAP;
export const kindMeta = (k: string) => MAP[(k as Kind) in MAP ? (k as Kind) : "LINK"];

export function KindBadge({ kind, withLabel = false }: { kind: string; withLabel?: boolean }) {
  const m = kindMeta(kind);
  const Icon = m.icon;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-1.5 py-1" style={{ background: `${m.color}1f`, color: ink(m.color) }} title={m.label}>
      <Icon size={14} />
      {withLabel && <span className="font-mono text-[10px] uppercase tracking-wider">{m.label}</span>}
    </span>
  );
}
