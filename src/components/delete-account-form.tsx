"use client";

import { useActionState } from "react";
import { deleteAccountAction, type ActionResult } from "@/app/actions";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(deleteAccountAction, null);
  return (
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor="confirm" className="label">Zur Bestätigung LÖSCHEN eintippen</label>
        <input id="confirm" name="confirm" autoComplete="off" className="input max-w-xs" aria-describedby={state && !state.ok ? "delete-error" : undefined} />
      </div>
      {state && !state.ok && (
        <p id="delete-error" role="alert" className="text-sm text-rose-800">{state.error}</p>
      )}
      <button className="btn bg-rose-700 text-white hover:bg-rose-800" disabled={pending}>
        {pending ? "Wird gelöscht …" : "Konto endgültig löschen"}
      </button>
    </form>
  );
}
