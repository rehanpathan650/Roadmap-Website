import { after } from "next/server";
import { ExternalLink } from "lucide-react";
import { PLATFORMS, getAccounts, platformIds, refreshStale, upcomingContests } from "@/lib/platforms";
import { AccountForm } from "@/components/account-form";
import { AccountBody, AccountHeader } from "@/components/account-cards";
import { ContestAlerts } from "@/components/contest-alerts";

export const metadata = { title: "Coding accounts" };

const PRACTICE = {
  cp: [
    { title: "CSES Problem Set", url: "https://cses.fi/problemset/" },
    { title: "Codeforces EDU", url: "https://codeforces.com/edu/courses" },
    { title: "AtCoder Problems (by difficulty)", url: "https://kenkoooo.com/atcoder/#/table/" },
    { title: "CLIST contest calendar", url: "https://clist.by/" },
    { title: "USACO Guide", url: "https://usaco.guide/" },
    { title: "LeetCode contests", url: "https://leetcode.com/contest/" },
  ],
  ai: [
    { title: "Kaggle competitions", url: "https://www.kaggle.com/competitions" },
    { title: "Hugging Face Daily Papers", url: "https://huggingface.co/papers" },
    { title: "Trending papers (Hugging Face)", url: "https://huggingface.co/papers/trending" },
    { title: "arXiv cs.LG (new)", url: "https://arxiv.org/list/cs.LG/new" },
    { title: "AI conference deadlines", url: "https://aideadlin.es/" },
  ],
};

export default async function AccountsPage() {
  after(refreshStale);
  const [accounts, contests] = await Promise.all([getAccounts(), upcomingContests(8)]);
  const have = new Set(accounts.map((a) => a.platform));
  const options = platformIds.map((id) => ({ id, label: `${PLATFORMS[id].label}${have.has(id) ? " (replace)" : ""}${PLATFORMS[id].live ? "" : " · link only"}` }));
  const cp = accounts.filter((a) => PLATFORMS[a.platform].group === "cp");
  const ai = accounts.filter((a) => PLATFORMS[a.platform].group === "ai");

  return (
    <div className="mx-auto max-w-6xl px-6 pt-32">
      <p className="label">Coding accounts</p>
      <h1 className="text-4xl font-semibold tracking-tight">Codeforces, LeetCode, AtCoder &amp; more</h1>
      <p className="mt-3 max-w-2xl text-fog">
        Add your handles and the stats are pulled from each site&apos;s public API (refreshed every 15 minutes, or press refresh). CodeChef and Kaggle have no public API, so they&apos;re saved as quick links.
      </p>

      <div className="mt-8 rounded-2xl border border-line bg-ink-2 p-5">
        <AccountForm options={options} />
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_320px]">
        <div className="space-y-10">
          <Section title="Competitive programming" accounts={cp} empty="Add your Codeforces, LeetCode or AtCoder handle above." />
          <Section title="AI engineering" accounts={ai} empty="Add GitHub or Hugging Face to see your repos, models and spaces." />
        </div>
        <aside className="space-y-6">
          <div className="rounded-2xl border border-line bg-ink-2 p-5">
            <ContestAlerts contests={contests} />
          </div>
          {(["cp", "ai"] as const).map((g) => (
            <div key={g} className="rounded-2xl border border-line bg-ink-2 p-5">
              <p className="label">{g === "cp" ? "Where to practice" : "Where to build & read"}</p>
              <ul className="space-y-1.5 text-sm">
                {PRACTICE[g].map((l) => (
                  <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-fog hover:text-paper">{l.title} <ExternalLink size={11} /></a></li>
                ))}
              </ul>
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}

function Section({ title, accounts, empty }: { title: string; accounts: Awaited<ReturnType<typeof getAccounts>>; empty: string }) {
  return (
    <section>
      <h2 className="mb-4 text-xl font-semibold">{title}</h2>
      {accounts.length ? (
        <div className="space-y-4">
          {accounts.map((a) => (
            <div key={a.id} className="rounded-2xl border border-line bg-ink-2 p-5">
              <AccountHeader acc={a} />
              {a.error && a.stats && <p className="mt-2 text-xs text-amber-700">Last refresh failed ({a.error}); showing previous stats.</p>}
              <div className="mt-4"><AccountBody acc={a} full /></div>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-line-2 p-6 text-sm text-fog">{empty}</p>
      )}
    </section>
  );
}
