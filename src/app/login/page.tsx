import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Unlock" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const next = (await searchParams).next;
  return (
    <div className="grid min-h-[80vh] place-items-center px-6 pt-24">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-ink-2 p-7">
        <span className="grid size-10 place-items-center rounded-full bg-paper font-mono text-xs font-bold text-ink">FK</span>
        <h1 className="mt-4 text-2xl font-semibold">My Roadmaps</h1>
        <p className="mt-1 text-sm text-fog">Private. Enter your password to continue.</p>
        <LoginForm next={typeof next === "string" ? next : "/"} />
      </div>
    </div>
  );
}
