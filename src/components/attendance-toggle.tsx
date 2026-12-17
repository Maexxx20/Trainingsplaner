"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setAttendanceAction } from "@/app/actions";
import type { AttendanceStatus } from "@/lib/types";

export function AttendanceToggle({
  trainingId,
  playerId,
  status,
  locked,
  compact = false,
}: {
  trainingId: string;
  playerId: string;
  status: AttendanceStatus | null;
  locked: boolean;
  compact?: boolean;
}) {
  const [optimistic, setOptimistic] = useOptimistic(status);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const set = (next: AttendanceStatus) => {
    setError(null);
    startTransition(async () => {
      setOptimistic(next);
      const r = await setAttendanceAction(trainingId, playerId, next);
      if (!r.ok) setError(r.error);
    });
  };

  const size = compact ? "min-h-9 px-3 text-xs" : "min-h-12 px-4 text-sm flex-1";
  return (
    <div className={compact ? "" : "space-y-2"}>
      <div className="flex gap-2" role="group" aria-label="An- oder abmelden">
        <button
          type="button"
          disabled={locked || pending}
          onClick={() => set("yes")}
          aria-pressed={optimistic === "yes"}
          className={`${size} inline-flex items-center justify-center rounded-xl border font-semibold transition-colors disabled:cursor-not-allowed ${
            optimistic === "yes"
              ? "border-emerald-700 bg-emerald-700 text-white"
              : "border-slate-300 bg-white text-slate-700 hover:bg-emerald-50 disabled:opacity-50"
          }`}
        >
          {optimistic === "yes" ? "✓ Dabei" : "Anmelden"}
        </button>
        <button
          type="button"
          disabled={locked || pending}
          onClick={() => set("no")}
          aria-pressed={optimistic === "no"}
          className={`${size} inline-flex items-center justify-center rounded-xl border font-semibold transition-colors disabled:cursor-not-allowed ${
            optimistic === "no"
              ? "border-slate-700 bg-slate-700 text-white"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          }`}
        >
          {optimistic === "no" ? "✕ Abgemeldet" : "Abmelden"}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
