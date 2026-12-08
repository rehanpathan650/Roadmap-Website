"use client";

import { useActionState, useState } from "react";
import { motion } from "motion/react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { login, type LoginState } from "@/actions/auth";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, null);
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  // Re-key the error so the shake replays on every failed attempt.
  const [attempt, setAttempt] = useState(0);
  const lowAttempts = state?.remaining !== undefined && state.remaining > 0 && state.remaining <= 3;

  return (
    <form action={action} onSubmit={() => setAttempt((n) => n + 1)} className="mt-8 space-y-4">
      <input type="hidden" name="next" value={next} />
      {/* Hidden username so password managers file this login under a stable name. */}
      <input type="text" name="username" value="owner" autoComplete="username" readOnly hidden />

      <label className="block">
        <span className="mb-2 block text-sm font-medium">Password</span>
        <span className="relative block">
          <input
            name="password"
            type={show ? "text" : "password"}
            required
            autoFocus
            autoComplete="current-password"
            maxLength={200}
            placeholder="••••••••••••"
            onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}
            aria-invalid={!!state?.error}
            aria-describedby={state?.error ? "login-error" : undefined}
            className={`input h-12 pl-4 pr-12 text-[15px] ${state?.error ? "border-red-500/60" : ""}`}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="focus-ring absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-fog transition hover:bg-ink-3 hover:text-paper"
            aria-label={show ? "Hide password" : "Show password"}
            aria-pressed={show}
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </span>
      </label>

      {caps && <p className="text-xs font-medium text-amber-700">Caps Lock is on.</p>}

      {state?.error && (
        <motion.div
          key={attempt}
          id="login-error"
          role="alert"
          initial={{ x: 0 }}
          animate={{ x: [0, -8, 8, -5, 5, 0] }}
          transition={{ duration: 0.4 }}
          className="flex items-start gap-2.5 rounded-xl border border-red-600/15 bg-red-600/[0.06] px-3.5 py-3 text-sm text-red-700"
        >
          <AlertCircle size={16} className="mt-px shrink-0" />
          <span>
            {state.error}
            {lowAttempts && (
              <span className="block text-xs text-red-700/80">
                {state.remaining} {state.remaining === 1 ? "attempt" : "attempts"} left before a 15-minute lockout.
              </span>
            )}
          </span>
        </motion.div>
      )}

      <button
        disabled={pending}
        className="focus-ring group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-paper text-sm font-semibold text-ink shadow-[0_8px_20px_-8px_rgb(15_23_42/0.5)] transition hover:-translate-y-px hover:shadow-[0_12px_24px_-10px_rgb(15_23_42/0.55)] active:translate-y-0 disabled:translate-y-0 disabled:opacity-60"
      >
        {pending ? <Loader2 size={16} className="animate-spin" /> : null}
        {pending ? "Signing in…" : "Sign in"}
        {!pending && <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />}
      </button>
    </form>
  );
}
