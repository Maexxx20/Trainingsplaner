"use client";

import { useActionState } from "react";
import { magicLinkAction, signInAction, type ActionResult } from "@/app/actions";

export function LoginForm({ next = "/", linkError = false }: { next?: string; linkError?: boolean }) {
  const [state, action, pending] = useActionState<(ActionResult & { sentTo?: string }) | null, FormData>(
    magicLinkAction,
    null,
  );
  const [pwState, pwAction, pwPending] = useActionState<ActionResult | null, FormData>(signInAction, null);

  if (state?.ok) {
    return (
      <div className="card space-y-2 p-5" role="status">
        <p className="font-semibold">Schau in dein Postfach</p>
        <p className="text-sm text-slate-600">
          Wir haben einen Anmeldelink an <strong>{state.sentTo}</strong> geschickt. Öffne ihn auf diesem Gerät, dann bist du
          angemeldet. Kein Passwort nötig.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {linkError && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Der Link ist abgelaufen oder wurde schon benutzt. Fordere einfach einen neuen an.
        </p>
      )}
      <form action={action} className="card space-y-4 p-5">
        <input type="hidden" name="next" value={next} />
        <div>
          <label className="label" htmlFor="email">E-Mail</label>
          <input id="email" name="email" type="email" autoComplete="email" inputMode="email" required className="input" />
        </div>
        {state && !state.ok && <p role="alert" className="text-sm text-rose-700">{state.error}</p>}
        <button className="btn-primary w-full" disabled={pending}>
          {pending ? "Link wird gesendet …" : "Anmeldelink per E-Mail"}
        </button>
        <p className="text-xs text-slate-600">Neu hier? Der Link legt dein Konto automatisch an.</p>
      </form>
      <details className="card p-5">
        <summary className="cursor-pointer text-sm font-semibold text-slate-700">Mit Passwort anmelden</summary>
        <form action={pwAction} className="mt-4 space-y-4">
          <input type="hidden" name="next" value={next} />
          <div>
            <label className="label" htmlFor="pw-email">E-Mail</label>
            <input id="pw-email" name="email" type="email" autoComplete="email" required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="password">Passwort</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
          </div>
          {pwState && !pwState.ok && <p role="alert" className="text-sm text-rose-700">{pwState.error}</p>}
          <button className="btn-secondary w-full" disabled={pwPending}>{pwPending ? "Anmelden …" : "Anmelden"}</button>
        </form>
      </details>
    </div>
  );
}
