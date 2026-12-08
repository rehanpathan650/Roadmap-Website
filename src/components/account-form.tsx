"use client";

import { useActionState } from "react";
import { saveAccount, type AccountFormState } from "@/actions/accounts";

export function AccountForm({ options, defaultPlatform }: { options: { id: string; label: string }[]; defaultPlatform?: string }) {
  const [state, action, pending] = useActionState<AccountFormState, FormData>(saveAccount, null);
  return (
    <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="sm:w-48">
        <span className="label">Platform</span>
        <select name="platform" defaultValue={defaultPlatform ?? options[0]?.id} className="input">
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
      <label className="flex-1">
        <span className="label">Handle / username</span>
        <input name="handle" required maxLength={40} placeholder="e.g. tourist" className="input" autoComplete="off" spellCheck={false} />
      </label>
      <button disabled={pending} className="focus-ring h-[46px] rounded-xl bg-paper px-6 text-sm font-medium text-ink disabled:opacity-50">
        {pending ? "Fetching…" : "Save & fetch"}
      </button>
      {state?.error && <p className="text-sm text-red-600 sm:basis-full">{state.error}</p>}
    </form>
  );
}
