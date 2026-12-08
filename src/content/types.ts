export type ResourceKind = "ARTICLE" | "VIDEO" | "PLAYLIST" | "BOOK" | "COURSE" | "DOCS" | "REPO" | "TOOL" | "LINK";

export type Res = { kind: ResourceKind; title: string; url: string; free?: boolean };

export type Topic = {
  id: string;
  title: string;
  description: string;
  resources: Res[];
  optional?: boolean;
};

export type Stage = {
  id: string;
  title: string;
  description: string;
  weeks: number;
  topics: Topic[];
};

export type Roadmap = {
  slug: string;
  title: string;
  short: string;
  tagline: string;
  description: string;
  accent: string;
  accent2: string;
  glyph: string;
  outcomes: string[];
  stages: Stage[];
  /** The well-known public roadmaps this one is curated from. */
  basedOn: Res[];
  /** Top picks across the whole path. */
  library: Res[];
};

export const r = (kind: ResourceKind, title: string, url: string, free = true): Res => ({ kind, title, url, free });
