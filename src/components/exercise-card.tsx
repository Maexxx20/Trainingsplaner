import { DeleteExerciseButton } from "./delete-exercise";
import type { Exercise } from "@/lib/types";
import { AREA_LABELS, CATEGORY_LABELS, FOCUS_LABELS } from "@/lib/labels";
import { IntensityDots } from "./intensity-dots";
import { DiagramLegend, RinkDiagram } from "./rink-diagram";
import { DIAGRAMS } from "../../data/diagrams";

export function ExerciseMeta({ exercise }: { exercise: Exercise }) {
  const players =
    exercise.maxPlayers >= 30 ? `ab ${exercise.minPlayers} Spieler` : `${exercise.minPlayers}–${exercise.maxPlayers} Spieler`;
  const goalies = exercise.goalies === 0 ? "ohne Goalie" : exercise.goalies === 1 ? "1 Goalie" : "2 Goalies";
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
      <span>
        {exercise.durationMin}–{exercise.durationMax} Min.
      </span>
      <span>{players}</span>
      <span>{goalies}</span>
      <span>{AREA_LABELS[exercise.area]}</span>
      <IntensityDots value={exercise.intensity} />
    </div>
  );
}

export function FocusChips({ exercise }: { exercise: Exercise }) {
  return (
    <div className="flex flex-wrap gap-1">
      {exercise.focus.map((f) => (
        <span key={f} className="chip border-ice-200 bg-ice-50 text-ice-700">
          {FOCUS_LABELS[f]}
        </span>
      ))}
    </div>
  );
}

export function ExerciseCard({ exercise, canDelete = false }: { exercise: Exercise; canDelete?: boolean }) {
  return (
    <article className={`card flex flex-col gap-3 p-4 ${exercise.teamId ? "border-ice-200" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold leading-snug text-slate-900">{exercise.name}</h3>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="chip border-slate-200 bg-slate-50 text-slate-600">{CATEGORY_LABELS[exercise.category]}</span>
          {exercise.teamId && <span className="chip border-ice-200 bg-ice-50 text-ice-700">Eigene Übung</span>}
        </span>
      </div>
      <p className="text-sm leading-relaxed text-slate-700">{exercise.description}</p>
      {DIAGRAMS[exercise.id] && (
        <details className="group text-sm">
          <summary className="cursor-pointer font-medium text-ice-700 hover:underline">Skizze anzeigen</summary>
          <figure className="mt-2 space-y-1">
            <RinkDiagram diagram={DIAGRAMS[exercise.id]} title={exercise.name} className="rounded-lg border border-slate-200 bg-slate-50" />
            <DiagramLegend />
          </figure>
        </details>
      )}
      <div className="mt-auto space-y-2">
        <FocusChips exercise={exercise} />
        <ExerciseMeta exercise={exercise} />
        {canDelete && <DeleteExerciseButton exerciseId={exercise.id} name={exercise.name} />}
      </div>
    </article>
  );
}
