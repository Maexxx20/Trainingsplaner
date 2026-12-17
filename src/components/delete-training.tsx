"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteTrainingAction } from "@/app/actions";

export function DeleteTraining({ trainingId, inSeries }: { trainingId: string; inSeries: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (future: boolean) => {
    const msg = future
      ? "Dieses und alle späteren Trainings der Serie löschen? Anmeldungen und Pläne gehen verloren."
      : "Dieses Training löschen? Anmeldungen und Plan gehen verloren.";
    if (!window.confirm(msg)) return;
    start(async () => {
      const r = await deleteTrainingAction(trainingId, future);
      if (!r.ok) return setError(r.error);
      router.replace("/trainer");
      router.refresh();
    });
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} className="btn border border-rose-200 text-rose-700 hover:bg-rose-50" onClick={() => run(false)}>
          Training löschen
        </button>
        {inSeries && (
          <button type="button" disabled={pending} className="btn border border-rose-200 text-rose-700 hover:bg-rose-50" onClick={() => run(true)}>
            Ab hier ganze Serie löschen
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </div>
  );
}
