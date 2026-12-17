"use client";

import { useState, useTransition } from "react";
import { setPlanShareAction } from "@/app/actions";
import { CopyField } from "./copy-field";

/** Link zum gespeicherten Plan teilen (nur lesen), z. B. für den Assistenztrainer. */
export function SharePlan({ trainingId, initialUrl }: { trainingId: string; initialUrl: string | null }) {
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle(enabled: boolean) {
    setError(null);
    startTransition(async () => {
      const r = await setPlanShareAction(trainingId, enabled);
      if (r.ok) setUrl(r.url ?? null);
      else setError(r.error);
    });
  }

  return (
    <div className="no-print space-y-2 rounded-xl border border-slate-200 p-3">
      {url ? (
        <>
          <CopyField label="Link zum Plan (nur lesen)" value={url} />
          <p className="text-sm text-slate-600">
            Wer den Link hat, sieht den Plan ohne Anmeldung. Spätere Änderungen sind sofort sichtbar.{" "}
            <button type="button" className="font-medium text-rose-800 underline" onClick={() => toggle(false)} disabled={pending}>
              Freigabe aufheben
            </button>
          </p>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn-secondary" onClick={() => toggle(true)} disabled={pending}>
            {pending ? "Link wird erstellt …" : "🔗 Link zum Plan teilen"}
          </button>
          <span className="text-sm text-slate-600">z. B. für den Assistenztrainer, nur zum Lesen</span>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
    </div>
  );
}
