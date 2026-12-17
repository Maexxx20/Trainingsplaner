"use client";

import { useState, useTransition } from "react";
import { deleteExerciseAction } from "@/app/actions";

export function DeleteExerciseButton({ exerciseId, name }: { exerciseId: string; name: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        className="text-sm font-medium text-rose-700 hover:underline disabled:opacity-50"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(`Übung „${name}“ löschen?`)) return;
          setError(null);
          start(async () => {
            const r = await deleteExerciseAction(exerciseId);
            if (!r.ok) setError(r.error);
          });
        }}
      >
        {pending ? "Wird gelöscht …" : "Übung löschen"}
      </button>
      {error && <p role="alert" className="mt-1 text-sm text-rose-700">{error}</p>}
    </div>
  );
}
