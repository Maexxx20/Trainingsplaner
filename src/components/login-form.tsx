"use client";

import { useActionState } from "react";
import { signInAction, type ActionResult } from "@/app/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(signInAction, null);
  return (
    <form action={action} className="card space-y-4 p-5">
      <div>
        <label className="label" htmlFor="email">E-Mail</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="password">Passwort</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
      </div>
      {state && !state.ok && <p role="alert" className="text-sm text-rose-700">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Anmelden …" : "Anmelden"}</button>
      <p className="text-xs text-slate-500">Im Demo-Modus ist keine Anmeldung nötig.</p>
    </form>
  );
}
