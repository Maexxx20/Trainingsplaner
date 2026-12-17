"use client";

import { useActionState, useState } from "react";
import { createTrainingAction, type ActionResult } from "@/app/actions";
import { FOCUS_LABELS, FOCUS_OPTIONS } from "@/lib/labels";

export function NewTrainingForm({ defaultDate }: { defaultDate: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(async (prev, formData) => {
    const result = await createTrainingAction(prev, formData);
    if (result.ok) setOpen(false);
    return result;
  }, null);

  if (!open) {
    return (
      <button className="btn-primary" onClick={() => setOpen(true)}>
        + Training erfassen
      </button>
    );
  }

  return (
    <form action={action} className="card space-y-4 p-4 sm:p-5">
      <h2 className="font-semibold">Neues Training</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="date">Datum</label>
          <input id="date" name="date" type="date" required defaultValue={defaultDate} className="input" />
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
      {state && !state.ok && <p role="alert" className="text-sm text-rose-700">{state.error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Speichern …" : "Training speichern"}</button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Abbrechen</button>
      </div>
    </form>
  );
}
