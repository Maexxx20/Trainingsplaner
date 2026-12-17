"use client";

import { useRef, useState, useTransition } from "react";
import { createExerciseAction } from "@/app/actions";
import { AREA_LABELS, CATEGORY_LABELS, CATEGORY_OPTIONS, FOCUS_LABELS, FOCUS_OPTIONS, INTENSITY_LABELS } from "@/lib/labels";

/** Extra 3: Trainer legt eine eigene Übung an, die nur sein Team sieht. */
export function NewExerciseForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // Bewusst ohne <form action>: React setzt das Formular sonst auch bei Fehlern zurück.
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setErrors([]);
    setMessage(null);
    start(async () => {
      const r = await createExerciseAction(null, data);
      if (r.ok) {
        formRef.current?.reset();
        setMessage(`„${r.createdName}“ ist in der Sammlung. Der Generator verwendet sie ab sofort.`);
        setOpen(false);
      } else {
        setErrors(r.errors?.length ? r.errors : [r.error]);
      }
    });
  };

  return (
    <div className="space-y-2">
      {message && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </p>
      )}
      {!open ? (
        <button type="button" className="btn-secondary" onClick={() => (setOpen(true), setMessage(null))}>
          + Eigene Übung hinzufügen
        </button>
      ) : (
        <form ref={formRef} onSubmit={submit} className="card space-y-4 p-4 sm:p-5" noValidate>
          <div>
            <h2 className="font-semibold">Eigene Übung</h2>
            <p className="text-sm text-slate-600">Nur dein Team sieht sie. Der Generator und die KI können sie verwenden.</p>
          </div>
          <div>
            <label className="label" htmlFor="ex-name">Name</label>
            <input id="ex-name" name="name" className="input" maxLength={60} required placeholder="z. B. 3-gegen-2 mit Nachläufer" />
          </div>
          <div>
            <label className="label" htmlFor="ex-desc">Beschreibung</label>
            <textarea
              id="ex-desc"
              name="description"
              className="input min-h-28 py-2"
              maxLength={800}
              required
              placeholder="Ablauf, worauf achten, Variante für Fortgeschrittene …"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Kategorie" name="category" options={CATEGORY_OPTIONS.map((c) => [c, CATEGORY_LABELS[c]])} defaultValue="main" />
            <Select label="Fläche" name="area" options={Object.entries(AREA_LABELS)} defaultValue="half" />
            <NumberInput label="Feldspieler ab" name="minPlayers" defaultValue={4} min={1} max={40} />
            <NumberInput label="Feldspieler bis" name="maxPlayers" defaultValue={30} min={1} max={40} />
            <NumberInput label="Dauer von (Min.)" name="durationMin" defaultValue={8} min={1} max={60} />
            <NumberInput label="Dauer bis (Min.)" name="durationMax" defaultValue={15} min={1} max={60} />
            <Select label="Goalies nötig" name="goalies" options={[["0", "Keiner"], ["1", "Mindestens 1"], ["2", "2"]]} defaultValue="0" />
            <Select
              label="Intensität"
              name="intensity"
              options={([1, 2, 3] as const).map((i) => [String(i), INTENSITY_LABELS[i]])}
              defaultValue="2"
            />
          </div>
          <fieldset>
            <legend className="label">Fokus (mehrere möglich)</legend>
            <div className="flex flex-wrap gap-2">
              {FOCUS_OPTIONS.filter((f) => f !== "mixed").map((f) => (
                <label key={f} className="chip cursor-pointer gap-1.5 border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 has-[:checked]:border-ice-600 has-[:checked]:bg-ice-600 has-[:checked]:text-white">
                  <input type="checkbox" name="focus" value={f} className="sr-only" />
                  {FOCUS_LABELS[f]}
                </label>
              ))}
            </div>
          </fieldset>
          {errors.length > 0 && (
            <ul role="alert" className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {errors.map((e) => (
                <li key={e}>• {e}</li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" disabled={pending}>{pending ? "Speichern …" : "Übung speichern"}</button>
            <button type="button" className="btn-ghost" onClick={() => (setOpen(false), setErrors([]))}>
              Abbrechen
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function Select({ label, name, options, defaultValue }: { label: string; name: string; options: [string, string][]; defaultValue: string }) {
  return (
    <div>
      <label className="label" htmlFor={`ex-${name}`}>{label}</label>
      <select id={`ex-${name}`} name={name} className="input" defaultValue={defaultValue}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </div>
  );
}

function NumberInput({ label, name, defaultValue, min, max }: { label: string; name: string; defaultValue: number; min: number; max: number }) {
  return (
    <div>
      <label className="label" htmlFor={`ex-${name}`}>{label}</label>
      <input id={`ex-${name}`} name={name} type="number" inputMode="numeric" className="input" defaultValue={defaultValue} min={min} max={max} step={1} />
    </div>
  );
}
