"use client";

import { useActionState, useState } from "react";
import { motion } from "motion/react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { login, type LoginState } from "@/actions/auth";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, null);
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  // Re-key the error so the shake replays on every failed attempt.
  const [attempt, setAttempt] = useState(0);

  return (
    <form action={action} onSubmit={() => setAttempt((n) => n + 1)} className="mt-7 space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="label">Password</span>
        <span className="relative block">
          <Lock size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fog" />
          <input
            name="password"
            type={show ? "text" : "password"}
            required
            autoFocus
            autoComplete="current-password"
            maxLength={200}
            onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}
            aria-invalid={!!state?.error}
            aria-describedby={state?.error ? "login-error" : undefined}
            className="input py-3 pl-10 pr-11"
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="focus-ring absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-fog hover:text-paper"
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </span>
      </label>

      {caps && <p className="text-xs text-amber-700">Caps Lock is on.</p>}

      {state?.error && (
        <motion.p
          key={attempt}
          id="login-error"
          role="alert"
          initial={{ x: 0 }}
          animate={{ x: [0, -8, 8, -5, 5, 0] }}
          transition={{ duration: 0.4 }}
          className="flex items-start gap-2 rounded-xl bg-red-600/[0.07] px-3 py-2.5 text-sm text-red-700"
        >
          <AlertCircle size={15} className="mt-0.5 shrink-0" /> {state.error}
        </motion.p>
      )}

      <button
        disabled={pending}
        className="focus-ring group flex w-full items-center justify-center gap-2 rounded-xl bg-paper py-3 text-sm font-medium text-ink transition hover:opacity-90 disabled:opacity-60"
      >
        {pending ? <Loader2 size={15} className="animate-spin" /> : null}
        {pending ? "Unlocking…" : "Unlock"}
        {!pending && <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />}
      </button>
    </form>
  );
}
