"use client";

import { useActionState, useState } from "react";
import { createTrainingAction, type ActionResult } from "@/app/actions";
import { FOCUS_LABELS, FOCUS_OPTIONS } from "@/lib/labels";
import { weekdayName } from "@/lib/series";
import { addDays } from "@/lib/time";

export function NewTrainingForm({ defaultDate }: { defaultDate: string }) {
  const [open, setOpen] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [date, setDate] = useState(defaultDate);
  const [created, setCreated] = useState<number | null>(null);
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(async (prev, formData) => {
    const result = await createTrainingAction(prev, formData);
    if (result.ok) {
      setOpen(false);
      setCreated(result.created ?? 1);
    }
    return result;
  }, null);

  if (!open) {
    return (
      <div className="flex flex-col items-start gap-1 sm:items-end">
        <button className="btn-primary" onClick={() => { setOpen(true); setCreated(null); }}>
          + Training erfassen
        </button>
        {created !== null && (
          <p role="status" className="text-sm text-emerald-700">
            {created === 1 ? "Training gespeichert." : `${created} Trainings gespeichert.`}
          </p>
        )}
      </div>
    );
  }

  return (
    <form action={action} className="card w-full space-y-4 p-4 sm:p-5">
      <h2 className="font-semibold">Neues Training</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="date">Datum</label>
          <input id="date" name="date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="startTime">Startzeit</label>
          <input id="startTime" name="startTime" type="time" required defaultValue="20:00" step={300} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="iceTimeMinutes">Eiszeit (Minuten)</label>
          <input
            id="iceTimeMinutes"
            name="iceTimeMinutes"
            type="number"
            min={15}
            max={180}
            step={5}
            required
            defaultValue={60}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="focus">Fokus</label>
          <select id="focus" name="focus" defaultValue="mixed" className="input">
            {FOCUS_OPTIONS.map((f) => (
              <option key={f} value={f}>{FOCUS_LABELS[f]}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="location">Ort (optional)</label>
          <input id="location" name="location" placeholder="z. B. Eishalle Nord" className="input" />
        </div>
      </div>
      <div className="rounded-xl bg-slate-50 p-3">
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            name="repeat"
            value="weekly"
            checked={repeat}
            onChange={(e) => setRepeat(e.target.checked)}
            className="h-5 w-5 accent-ice-600"
          />
          Jede Woche wiederholen{date ? ` (jeden ${weekdayName(date)})` : ""}
        </label>
        {repeat && (
          <div className="mt-2 sm:max-w-xs">
            <label className="label" htmlFor="until">Bis und mit</label>
            <input id="until" name="until" type="date" required min={date} defaultValue={addDays(date || defaultDate, 7 * 11)} className="input" />
            <p className="mt-1 text-xs text-slate-600">Höchstens 52 Termine. Einzelne Termine lassen sich später löschen.</p>
          </div>
        )}
      </div>
      {state && !state.ok && <p role="alert" className="text-sm text-rose-700">{state.error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Speichern …" : "Training speichern"}</button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Abbrechen</button>
      </div>
    </form>
  );
}
