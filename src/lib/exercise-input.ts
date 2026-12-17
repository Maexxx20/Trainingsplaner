// Eingabe und Prüfung für eigene Übungen eines Teams (Extra 3). Reine Funktionen.

import type { Exercise, ExerciseCategory, Focus, IceArea } from "./types";
import { CATEGORY_OPTIONS, FOCUS_OPTIONS } from "./labels";

export type ExerciseInput = Omit<Exercise, "id" | "teamId" | "family">;

const AREAS: IceArea[] = ["full", "half", "third", "zone"];

export type ParseResult = { ok: true; input: ExerciseInput } | { ok: false; errors: string[] };

function int(v: FormDataEntryValue | null): number {
  const n = Number(String(v ?? "").trim());
  return Number.isInteger(n) ? n : NaN;
}

/** Liest das Formular und prüft alle Werte. Fehlermeldungen sind für den Trainer formuliert. */
export function parseExerciseForm(form: FormData): ParseResult {
  const errors: string[] = [];
  const name = String(form.get("name") ?? "").replace(/\s+/g, " ").trim();
  const description = String(form.get("description") ?? "").trim();
  const category = String(form.get("category") ?? "") as ExerciseCategory;
  const area = String(form.get("area") ?? "") as IceArea;
  const focus = form
    .getAll("focus")
    .map(String)
    .filter((f): f is Exclude<Focus, "mixed"> => f !== "mixed" && FOCUS_OPTIONS.includes(f as Focus));
  const minPlayers = int(form.get("minPlayers"));
  const maxPlayers = int(form.get("maxPlayers"));
  const goalies = int(form.get("goalies"));
  const durationMin = int(form.get("durationMin"));
  const durationMax = int(form.get("durationMax"));
  const intensity = int(form.get("intensity"));

  if (name.length < 3 || name.length > 60) errors.push("Der Name braucht 3 bis 60 Zeichen.");
  if (description.length < 10 || description.length > 800) errors.push("Die Beschreibung braucht 10 bis 800 Zeichen.");
  if (!CATEGORY_OPTIONS.includes(category)) errors.push("Bitte eine Kategorie wählen.");
  if (!AREAS.includes(area)) errors.push("Bitte eine Fläche wählen.");
  if (!(minPlayers >= 1 && minPlayers <= 40)) errors.push("Mindestens 1 bis 40 Feldspieler.");
  if (!(maxPlayers >= 1 && maxPlayers <= 40)) errors.push("Höchstens 1 bis 40 Feldspieler.");
  if (minPlayers > maxPlayers) errors.push("Die Mindestzahl Spieler ist grösser als die Höchstzahl.");
  if (![0, 1, 2].includes(goalies)) errors.push("Goalies: 0, 1 oder 2.");
  if (!(durationMin >= 1 && durationMin <= 60)) errors.push("Dauer von: 1 bis 60 Minuten.");
  if (!(durationMax >= 1 && durationMax <= 60)) errors.push("Dauer bis: 1 bis 60 Minuten.");
  if (durationMin > durationMax) errors.push("Die kürzeste Dauer ist länger als die längste.");
  if (![1, 2, 3].includes(intensity)) errors.push("Bitte eine Intensität wählen.");
  if (errors.length) return { ok: false, errors };

  return {
    ok: true,
    input: {
      name,
      description,
      focus: [...new Set(focus)],
      category,
      area,
      minPlayers,
      maxPlayers,
      goalies: goalies as 0 | 1 | 2,
      durationMin,
      durationMax,
      intensity: intensity as 1 | 2 | 3,
    },
  };
}
