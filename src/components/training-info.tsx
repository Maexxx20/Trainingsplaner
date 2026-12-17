import type { Training } from "@/lib/types";
import { FOCUS_LABELS } from "@/lib/labels";
import { formatDateShort } from "@/lib/time";

export function TrainingInfo({ training, timezone }: { training: Training; timezone: string }) {
  return (
    <div className="space-y-1">
      <p className="text-lg font-semibold text-slate-900">
        {formatDateShort(training.date, timezone)} · {training.startTime} Uhr
      </p>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
        <span>{training.iceTimeMinutes} Min. Eiszeit</span>
        {training.location && <span>· {training.location}</span>}
        <span className="chip border-ice-200 bg-ice-50 text-ice-700">{FOCUS_LABELS[training.focus]}</span>
      </p>
    </div>
  );
}

export function DeadlineBadge({ open, relative }: { open: boolean; relative: string }) {
  return open ? (
    <span className="chip border-emerald-200 bg-emerald-50 text-emerald-700">Anmeldeschluss {relative}</span>
  ) : (
    <span className="chip border-slate-300 bg-slate-100 text-slate-700">Anmeldeschluss vorbei</span>
  );
}
