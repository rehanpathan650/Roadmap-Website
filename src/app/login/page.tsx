import { LoginForm } from "@/components/login-form";
import { roadmaps } from "@/content";

export const metadata = { title: "Unlock" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const next = (await searchParams).next;
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-4 py-10">
      {/* soft background: grid + two accent glows from the roadmaps */}
      <div className="grid-bg pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${roadmaps[0].accent}26, transparent 65%)` }} />
      <div className="pointer-events-none absolute -bottom-48 -right-40 size-[36rem] rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${roadmaps[1].accent}26, transparent 65%)` }} />

      <div className="relative grid w-full max-w-4xl overflow-hidden rounded-3xl border border-line bg-ink-2 shadow-[0_30px_80px_-30px_rgb(15_23_42/0.35)] md:grid-cols-[1.1fr_1fr]">
        {/* Left: what's behind the door */}
        <div className="relative hidden flex-col justify-between bg-paper p-10 text-ink md:flex">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-full bg-ink font-mono text-[11px] font-bold text-paper">FK</span>
              <span className="font-semibold">My Roadmaps</span>
            </div>
            <h2 className="mt-12 text-3xl font-semibold leading-tight">Two roadmaps.<br />One place to track them.</h2>
            <p className="mt-3 text-sm text-ink/70">Progress, ratings, contests, notes and resources for the things you&apos;re getting good at.</p>
          </div>
          <ul className="mt-10 space-y-3">
            {roadmaps.map((m) => (
              <li key={m.slug} className="flex items-center gap-3 rounded-2xl bg-ink/[0.06] p-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl font-mono text-sm font-bold text-white" style={{ background: m.accent }}>{m.glyph}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{m.title}</span>
                  <span className="block truncate text-xs text-ink/60">{m.tagline}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Right: the form */}
        <div className="p-8 sm:p-10">
          <div className="flex items-center gap-2.5 md:hidden">
            <span className="grid size-9 place-items-center rounded-full bg-paper font-mono text-[11px] font-bold text-ink">FK</span>
            <span className="font-semibold">My Roadmaps</span>
          </div>
          <h1 className="mt-8 text-2xl font-semibold tracking-tight md:mt-6">Welcome back</h1>
          <p className="mt-1.5 text-sm text-fog">This space is private. Enter your password to continue.</p>
          <LoginForm next={typeof next === "string" ? next : "/"} />
          <p className="mt-8 border-t border-line pt-5 text-xs leading-relaxed text-fog">
            Forgot it? In the project folder run <code className="rounded bg-ink-3 px-1.5 py-0.5 font-mono text-[11px] text-paper">npm.cmd run set-password</code>, then restart the app.
          </p>
        </div>
      </div>
    </div>
  );
}
