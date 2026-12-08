import Link from "next/link";
import { roadmaps } from "@/content";

export function Footer() {
  return (
    <footer className="relative mt-32 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <p className="text-2xl font-semibold">Keep going. One topic a day.</p>
          <p className="mt-3 max-w-sm text-sm text-fog">
            Built on USACO Guide, CP-Algorithms, CSES, Codeforces EDU, Karpathy, fast.ai, Hugging Face and the papers that shaped modern AI.
          </p>
        </div>
        <div>
          <p className="label">Roadmaps</p>
          <ul className="space-y-2 text-sm">
            {roadmaps.map((m) => (
              <li key={m.slug}><Link className="text-fog hover:text-paper" href={`/roadmaps/${m.slug}`}>{m.title}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="label">Me</p>
          <ul className="space-y-2 text-sm">
            <li><Link className="text-fog hover:text-paper" href="/">Dashboard</Link></li>
            <li><Link className="text-fog hover:text-paper" href="/accounts">Coding accounts</Link></li>
            <li><Link className="text-fog hover:text-paper" href="/guides">My guides</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
