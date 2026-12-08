import { LockKeyhole, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/login-form";
import { roadmaps } from "@/content";

export const metadata = { title: "Sign in" };

// Codeforces rank bands, bottom to top. Purely decorative: nothing on this page reads real data,
// because it's shown to anyone before they sign in.
const BANDS = [
  { color: "#9ca3af", name: "Newbie" },
  { color: "#22c55e", name: "Pupil" },
  { color: "#06b6d4", name: "Specialist" },
  { color: "#3b82f6", name: "Expert" },
  { color: "#a855f7", name: "Candidate Master" },
];
const CURVE = "M0,150 C30,148 45,132 70,136 S110,112 135,116 S170,96 195,92 S235,70 260,74 S300,48 325,44 S365,30 400,18";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const next = (await searchParams).next;
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-4 py-10">
      <div className="grid-bg pointer-events-none absolute inset-0" />

      <main className="relative grid w-full max-w-[60rem] overflow-hidden rounded-[1.75rem] border border-line bg-ink-2 shadow-[0_40px_100px_-40px_rgb(15_23_42/0.45)] md:grid-cols-[1fr_minmax(22rem,1fr)]">
        {/* Left: a quiet picture of what's behind the door */}
        <section aria-hidden className="relative hidden flex-col overflow-hidden bg-paper p-9 text-ink md:flex">
          <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full blur-3xl" style={{ background: `${roadmaps[0].accent}33` }} />
          <div className="pointer-events-none absolute -bottom-28 -left-16 size-72 rounded-full blur-3xl" style={{ background: `${roadmaps[1].accent}2b` }} />

          <div className="relative flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-ink text-paper">
              <LockKeyhole size={15} />
            </span>
            <span className="text-sm font-semibold">My Roadmaps</span>
          </div>

          <h2 className="relative mt-10 text-[1.75rem] font-semibold leading-[1.15] tracking-tight">
            Climb steadily.
            <br />
            <span className="text-ink/55">Track every step.</span>
          </h2>

          {/* Decorative rating curve across rank bands */}
          <div className="relative mt-8 rounded-2xl border border-ink/10 bg-ink/[0.04] p-4">
            <svg viewBox="0 0 400 160" className="h-36 w-full" preserveAspectRatio="none">
              {BANDS.map((b, i) => (
                <rect key={b.name} x="0" y={160 - (i + 1) * 32} width="400" height="32" fill={b.color} opacity="0.13" />
              ))}
              <path d={`${CURVE} L400,160 L0,160 Z`} fill="url(#curveFill)" />
              <path d={CURVE} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="login-draw" pathLength={1} />
              <circle cx="400" cy="18" r="4" fill="#a855f7" className="login-pop" />
              <defs>
                <linearGradient id="curveFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="currentColor" stopOpacity="0.18" />
                  <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>
            </svg>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
              {BANDS.map((b) => (
                <span key={b.name} className="flex items-center gap-1.5 text-[11px] text-ink/60">
                  <span className="size-2 rounded-full" style={{ background: b.color }} />
                  {b.name}
                </span>
              ))}
            </div>
          </div>

          <ul className="relative mt-auto space-y-2 pt-8">
            {roadmaps.map((m) => (
              <li key={m.slug} className="flex items-center gap-2.5 rounded-xl bg-ink/[0.06] p-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold text-white" style={{ background: m.accent }}>
                  {m.glyph}
                </span>
                <span className="min-w-0"><span className="block text-[13px] font-medium">{m.title}</span><span className="block truncate text-[11px] text-ink/55">{m.tagline}</span></span>
              </li>
            ))}
          </ul>
        </section>

        {/* Right: the form */}
        <section className="flex flex-col p-8 sm:p-11">
          <div className="flex items-center gap-2.5 md:hidden">
            <span className="grid size-8 place-items-center rounded-lg bg-paper text-ink">
              <LockKeyhole size={15} />
            </span>
            <span className="text-sm font-semibold">My Roadmaps</span>
          </div>

          <div className="my-auto pt-10 md:pt-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-fog">Private space</p>
            <h1 className="mt-2 text-[2rem] font-semibold leading-tight tracking-tight">Welcome back</h1>
            <p className="mt-2 text-sm leading-relaxed text-fog">Enter your password to open your dashboard.</p>
            <LoginForm next={typeof next === "string" ? next : "/"} />
          </div>

          <p className="mt-10 flex items-center gap-2 border-t border-line pt-5 text-xs text-fog">
            <ShieldCheck size={14} className="shrink-0" />
            Owner only. You stay signed in on this device for 30 days.
          </p>
        </section>
      </main>
    </div>
  );
}
