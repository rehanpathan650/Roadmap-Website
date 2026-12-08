"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/actions/auth";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, null);
  return (
    <form action={action} className="mt-6 space-y-3">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="label">Password</span>
        <input name="password" type="password" required autoFocus autoComplete="current-password" className="input" maxLength={200} />
      </label>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button disabled={pending} className="focus-ring w-full rounded-xl bg-paper py-3 text-sm font-medium text-ink disabled:opacity-50">
        {pending ? "Checking…" : "Unlock"}
      </button>
    </form>
  );
}
