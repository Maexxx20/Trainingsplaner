// Vorlagen auf ein Training anwenden. Reine Funktionen.

import type { Exercise, PlanTemplate } from "./types";
import { fitDurations, withStartMinutes, type PlanItem } from "./generator";

export interface AppliedTemplate {
  items: PlanItem[];
  /** Übungen der Vorlage, die es nicht mehr gibt */
  missing: number;
  /** Wurden die Minuten an eine andere Eiszeit angepasst? */
  adjusted: boolean;
  /** Konnte die Eiszeit nicht erreicht werden? (Plan bleibt, der Trainer sieht den Hinweis der Prüfung) */
  unfitted: boolean;
}

export function applyTemplate(template: PlanTemplate, exercises: Exercise[], iceTimeMinutes: number): AppliedTemplate {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const found = template.items
    .map((i) => ({ exercise: byId.get(i.exerciseId), durationMinutes: i.durationMinutes }))
    .filter((i): i is { exercise: Exercise; durationMinutes: number } => !!i.exercise);
  const missing = template.items.length - found.length;

  const total = found.reduce((s, i) => s + i.durationMinutes, 0);
  if (total === iceTimeMinutes || found.length === 0) {
    return { items: withStartMinutes(found), missing, adjusted: false, unfitted: false };
  }

  // Minuten proportional verteilen, dann innerhalb der erlaubten Spannen auf die Eiszeit bringen.
  const factor = iceTimeMinutes / total;
  const fitted = fitDurations(
    found.map((i) => ({
      min: i.exercise.durationMin,
      max: i.exercise.durationMax,
      preferred: Math.round(i.durationMinutes * factor),
      priority: i.exercise.category === "main" ? 0 : 1,
    })),
    iceTimeMinutes,
  );
  if (!fitted) return { items: withStartMinutes(found), missing, adjusted: false, unfitted: true };
  return {
    items: withStartMinutes(found.map((i, idx) => ({ ...i, durationMinutes: fitted[idx] }))),
    missing,
    adjusted: true,
    unfitted: false,
  };
}
