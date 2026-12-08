import { PrismaClient, type ResourceKind } from "@prisma/client";

const db = new PrismaClient();

type SeedRes = [ResourceKind, string, string, string?];
type SeedGuide = {
  slug: string;
  title: string;
  summary: string;
  roadmapSlug: "ai-engineer" | "competitive-programming";
  topicId?: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  tags: string[];
  content: string;
  resources: SeedRes[];
  parent?: string;
};

const guides: SeedGuide[] = [
  {
    slug: "codeforces-rating-plan",
    title: "Codeforces: a rating plan from 800 to Expert",
    summary: "What to practise at each rating band, how many problems, and how to run contests and upsolving.",
    roadmapSlug: "competitive-programming",
    topicId: "practice-method",
    level: "Beginner",
    tags: ["codeforces", "rating", "plan"],
    content: `## The loop

1. **One rated contest a week** (Div. 2, Div. 3 or Educational). No rated round that week? Do a virtual contest.
2. **Upsolve** the first problem you couldn't solve in every contest, the same day or the next.
3. **Daily practice in your target band: rating +100 to +300.** The dashboard picks problems for you every day.
4. **Weak tags get a week each.** Read the matching topic on the roadmap, then solve 10 problems with that tag.

## By rating

| Band | Focus | Daily |
|---|---|---|
| 800–1200 | implementation, math, greedy, brute force; speed on A/B | 3–4 problems |
| 1200–1400 | sorting, binary search, prefix sums, constructive | 3 problems |
| 1400–1600 | DP basics, graphs (BFS/DFS), number theory, two pointers | 2–3 problems |
| 1600–1900 | DSU, segment trees, harder DP, combinatorics | 2 problems |

## Rules that help
- Stuck for 30–45 minutes? Read **one hint**, then the editorial. Then re-code it from memory.
- Keep a mistakes log: one line per wrong answer (overflow, off-by-one, missed edge case).
- Don't grind problems below your rating for volume. It feels productive and doesn't move rating.
`,
    resources: [
      ["VIDEO", "Errichto: Binary search tutorial", "https://www.youtube.com/watch?v=GU7DpgHINWQ"],
      ["PLAYLIST", "Kartik Arora: DP beginner → advanced", "https://www.youtube.com/playlist?list=PLb3g_Z8nEv1h1w6MI8vNMuL_wrI0FtqE7"],
      ["ARTICLE", "USACO Guide: How to practice", "https://usaco.guide/general/practicing"],
      ["TOOL", "CLIST: contest calendar", "https://clist.by/"],
      ["COURSE", "Codeforces EDU", "https://codeforces.com/edu/courses"],
    ],
  },
  {
    slug: "upsolving-routine",
    title: "Upsolving routine (after every contest)",
    summary: "A 45-minute checklist to turn every contest into new skills.",
    roadmapSlug: "competitive-programming",
    topicId: "upsolving",
    level: "Beginner",
    tags: ["upsolving", "contests"],
    parent: "codeforces-rating-plan",
    content: `1. Re-read the first unsolved problem. Write what you tried in 2 lines.
2. Think 20 more minutes **without** a timer pressure.
3. Read the editorial's first paragraph only. Try again.
4. Read the full editorial, then **close it and code it yourself**.
5. Log the idea in one sentence ("sort by end time, then greedy").
6. Solve one more problem with the same tag within 3 days.`,
    resources: [["ARTICLE", "Codeforces: problemset sorted by rating", "https://codeforces.com/problemset?order=BY_RATING_ASC"]],
  },
  {
    slug: "start-ai-research",
    title: "Getting started with AI research",
    summary: "Where to find papers, how to read them, how to reproduce one, and how to get to your first write-up.",
    roadmapSlug: "ai-engineer",
    topicId: "find-papers",
    level: "Intermediate",
    tags: ["research", "papers", "arxiv"],
    content: `## Where to find papers
- **Hugging Face Daily Papers**: the community's daily pick of new arXiv papers.
- **arXiv cs.LG / cs.CL / cs.CV "new"** listings: everything, unfiltered.
- **OpenReview**: ICLR / NeurIPS submissions *with reviews*. Reading reviews teaches taste fast.
- **Semantic Scholar / Connected Papers**: follow citations backward and forward.

## How to read one (three passes)
1. Title, abstract, figures, conclusion: 10 minutes. Decide if it's worth more.
2. Method and experiments, skipping proofs: 1 hour. Write a 5-line summary.
3. Re-derive the key equation and read the code: a few hours. Only for papers you'll build on.

## First project
Pick a paper with code and a small model. Reproduce one table on a single GPU (Colab/Kaggle), then change **one thing** and measure it. That ablation is a blog post; three of them are a workshop paper.
`,
    resources: [
      ["TOOL", "Hugging Face Daily Papers", "https://huggingface.co/papers"],
      ["DOCS", "arXiv cs.LG (new)", "https://arxiv.org/list/cs.LG/new"],
      ["TOOL", "OpenReview", "https://openreview.net/"],
      ["ARTICLE", "S. Keshav: How to Read a Paper (PDF)", "http://ccr.sigcomm.org/online/files/p83-keshavA.pdf"],
      ["VIDEO", "Yannic Kilcher: \"Attention Is All You Need\" walkthrough", "https://www.youtube.com/watch?v=iDulhoQ2pro"],
      ["VIDEO", "Karpathy: Let's reproduce GPT-2 (124M)", "https://www.youtube.com/watch?v=l8pRSuU81PU"],
      ["PLAYLIST", "Stanford CS336: Language Modeling from Scratch", "https://www.youtube.com/playlist?list=PLoROMvodv4rOY23Y0BoGoBGgQ1zmU_MT_"],
    ],
  },
  {
    slug: "gpt-from-scratch-watch-along",
    title: "Watch-along: build GPT from scratch",
    summary: "The order to watch Karpathy, 3Blue1Brown and Umar Jamil so transformers fully click.",
    roadmapSlug: "ai-engineer",
    topicId: "transformers",
    level: "Intermediate",
    tags: ["transformers", "gpt", "youtube"],
    content: `Watch in this order, coding along in a notebook:

1. 3Blue1Brown, *Transformers* and *Attention*: intuition first.
2. Karpathy, *Let's build GPT*: write every line yourself.
3. Karpathy, *GPT tokenizer*: why tokenization causes half of LLM weirdness.
4. Umar Jamil, *Transformer explained*: the math, carefully.
5. Karpathy, *Reproduce GPT-2*: scaling the toy into a real training run.`,
    resources: [
      ["VIDEO", "3Blue1Brown: Transformers, the tech behind LLMs", "https://www.youtube.com/watch?v=wjZofJX0v4M"],
      ["VIDEO", "3Blue1Brown: Attention in transformers", "https://www.youtube.com/watch?v=eMlx5fFNoYc"],
      ["VIDEO", "Karpathy: Let's build GPT", "https://www.youtube.com/watch?v=kCc8FmEb1nY"],
      ["VIDEO", "Karpathy: Let's build the GPT tokenizer", "https://www.youtube.com/watch?v=zduSFxRajkE"],
      ["VIDEO", "Umar Jamil: Transformer explained", "https://www.youtube.com/watch?v=bCz4OMemCcA"],
      ["PLAYLIST", "Karpathy: Neural Networks: Zero to Hero", "https://www.youtube.com/playlist?list=PLAqhIrjkxbuWI23v9cThsA9GvCAUhRvKZ"],
    ],
  },
];

async function main() {
  // On deploys: seed a fresh database only, so guides you deleted don't come back.
  if (process.env.SEED_IF_EMPTY && (await db.guide.count()) > 0) {
    console.log("[seed] guides exist; skipping.");
    return;
  }
  const ids = new Map<string, string>();
  for (const g of guides) {
    const existing = await db.guide.findUnique({ where: { slug: g.slug } });
    if (existing) {
      ids.set(g.slug, existing.id);
      continue;
    }
    const created = await db.guide.create({
      data: {
        slug: g.slug,
        title: g.title,
        summary: g.summary,
        content: g.content,
        roadmapSlug: g.roadmapSlug,
        topicId: g.topicId,
        level: g.level,
        tags: g.tags,
        parentId: g.parent ? ids.get(g.parent) : undefined,
        resources: { create: g.resources.map(([kind, title, url, note], position) => ({ kind, title, url, note, position })) },
      },
    });
    ids.set(g.slug, created.id);
  }
  console.log(`[seed] ${guides.length} guides ready.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
