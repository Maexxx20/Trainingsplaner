// Bausteine der Startseite: "Screenshots" aus echten App-Elementen (gleiche Klassen und Komponenten),
// aber mit festen Beispieldaten, damit die Seite statisch und schnell bleibt.

import { EXERCISES } from "../../data/exercises";
import { generatePlan } from "@/lib/generator";
import { CATEGORY_LABELS, FOCUS_LABELS } from "@/lib/labels";
import { IntensityDots } from "./intensity-dots";

export function PhoneFrame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <figure className="mx-auto w-full max-w-[20rem]" aria-label={label}>
      <div className="rounded-[2.2rem] border border-slate-200 bg-white p-2 shadow-xl shadow-slate-200/70">
        <div className="overflow-hidden rounded-[1.7rem] border border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-ice-600 text-[10px] font-bold text-white">ET</span>
            <span className="text-sm font-semibold">Eistraining</span>
          </div>
          <div className="space-y-3 p-3" aria-hidden>
            {children}
          </div>
        </div>
      </div>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}

/** Spieleransicht: ein Training mit An-/Abmelden */
export function PlayerMock() {
  return (
    <PhoneFrame label="Spieleransicht: Training mit Knöpfen zum An- und Abmelden">
      <p className="px-1 text-xs font-medium text-ice-700">EHC Seeland · Senioren 1</p>
      <div className="card space-y-3 p-4">
        <div>
          <p className="font-semibold">Di., 12. Jan. · 18:15 Uhr</p>
          <p className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            60 Min. Eiszeit · Eishalle Nord
            <span className="chip border-ice-200 bg-ice-50 px-2 py-0.5 text-[11px] text-ice-700">Passspiel</span>
          </p>
          <span className="chip mt-2 border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700">
            Anmeldeschluss in 2 Tagen
          </span>
        </div>
        <p className="text-xs text-slate-600">
          Angemeldet: <strong>13 Feldspieler, 2 Goalies</strong>
        </p>
        <div className="flex gap-2">
          <span className="flex h-10 flex-1 items-center justify-center rounded-xl border border-emerald-600 bg-emerald-600 text-sm font-semibold text-white">
            ✓ Dabei
          </span>
          <span className="flex h-10 flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700">
            Abmelden
          </span>
        </div>
      </div>
      <div className="card space-y-2 p-4 opacity-80">
        <p className="font-semibold">Do., 14. Jan. · 20:30 Uhr</p>
        <div className="flex gap-2">
          <span className="flex h-10 flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700">
            Dabei
          </span>
          <span className="flex h-10 flex-1 items-center justify-center rounded-xl border border-rose-600 bg-rose-600 text-sm font-semibold text-white">
            ✕ Abgemeldet
          </span>
        </div>
      </div>
    </PhoneFrame>
  );
}

/** Traineransicht: Zählung und Namen */
export function CoachMock() {
  const yes = ["Lena B.", "Remo B.", "David F.", "Lars G.", "Yannick G.", "Fabian H."];
  return (
    <PhoneFrame label="Traineransicht: Anzahl angemeldeter Feldspieler und Goalies">
      <div className="card p-4">
        <p className="text-xs text-slate-500">Definitiv (Anmeldeschluss vorbei)</p>
        <p className="mt-1 text-2xl font-bold leading-tight text-ice-700">15 Feldspieler, 2 Goalies</p>
        <p className="text-xs text-slate-500">3 abgemeldet · 1 noch nicht gemeldet</p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            ["15", "Feldspieler"],
            ["2", "Goalies"],
            ["1", "offen"],
          ].map(([v, l]) => (
            <div key={l} className="rounded-xl bg-ice-50 py-2">
              <p className="text-xl font-bold text-ice-700">{v}</p>
              <p className="text-[11px] text-slate-600">{l}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="card p-4">
        <p className="text-sm font-semibold">Angemeldet: Feldspieler</p>
        <ul className="mt-2 space-y-1 text-sm">
          {yes.map((n) => (
            <li key={n} className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> {n}
            </li>
          ))}
          <li className="text-xs text-slate-500">… und 9 weitere</li>
        </ul>
      </div>
    </PhoneFrame>
  );
}

/** Einstellungen des Generators */
export function SettingsMock() {
  return (
    <PhoneFrame label="Plan-Einstellungen: Spieler, Goalies, Eiszeit und Fokus">
      <div className="card space-y-3 p-4">
        <p className="text-sm font-semibold">Einstellungen</p>
        <div className="grid grid-cols-2 gap-2">
          {[
            ["Feldspieler", "15"],
            ["Goalies", "2"],
            ["Eiszeit (Min.)", "60"],
            ["Fokus", "Passspiel"],
          ].map(([l, v]) => (
            <div key={l}>
              <p className="mb-1 text-xs font-medium text-slate-700">{l}</p>
              <p className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm">{v}</p>
            </div>
          ))}
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-slate-700">Notiz für den KI-Vorschlag</p>
          <p className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-600">
            Match am Samstag, eher locker
          </p>
        </div>
        <div className="flex gap-2">
          <span className="btn-primary min-h-10 flex-1 text-sm">Plan erstellen</span>
          <span className="btn-secondary min-h-10 text-sm">✨ KI</span>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 px-1">
        {(["passing", "buildup", "shooting", "special_teams", "skating", "goalie"] as const).map((f) => (
          <span
            key={f}
            className={`chip px-2 py-0.5 text-[11px] ${f === "passing" ? "border-ice-600 bg-ice-600 text-white" : "border-slate-200 bg-white text-slate-600"}`}
          >
            {FOCUS_LABELS[f]}
          </span>
        ))}
      </div>
    </PhoneFrame>
  );
}

function clock(start: string, plus: number) {
  const [h, m] = start.split(":").map(Number);
  const t = h * 60 + m + plus;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** Ein echter Plan aus dem regelbasierten Generator (fester Seed, damit die Seite stabil bleibt) */
export function PlanMock() {
  const result = generatePlan({ fieldPlayers: 15, goalies: 2, iceTimeMinutes: 60, focus: "passing", exercises: EXERCISES, seed: 20260112 });
  const items = result.ok ? result.plan.items : [];
  return (
    <PhoneFrame label="Fertiger Trainingsplan mit Zeiten und Übungen">
      <div className="px-1">
        <p className="text-sm font-bold">Trainingsplan · Di., 12. Jan.</p>
        <p className="text-[11px] text-slate-600">18:15 Uhr · 60 Min. · 15 Feldspieler, 2 Goalies · Passspiel</p>
      </div>
      {items.map((item) => (
        <div key={item.exercise.id} className="card flex overflow-hidden">
          <div
            className={`flex w-14 shrink-0 flex-col items-center justify-center border-r border-slate-100 px-1 py-2 text-center ${
              item.exercise.category === "main" ? "bg-white" : item.exercise.category === "game" ? "bg-amber-50" : "bg-ice-50"
            }`}
          >
            <span className="text-xs font-bold tabular-nums">{clock("18:15", item.startMinute)}</span>
            <span className="text-[10px] text-slate-500">{item.durationMinutes} Min.</span>
          </div>
          <div className="min-w-0 flex-1 px-3 py-2">
            <p className="truncate text-sm font-semibold">{item.exercise.name}</p>
            <p className="flex items-center gap-2 text-[11px] text-slate-500">
              {CATEGORY_LABELS[item.exercise.category]} <IntensityDots value={item.exercise.intensity} />
            </p>
          </div>
        </div>
      ))}
      <p className="px-1 text-right text-[11px] text-slate-500">Total 60 von 60 Minuten</p>
    </PhoneFrame>
  );
}
