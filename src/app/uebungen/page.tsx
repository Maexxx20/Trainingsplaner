import { Suspense } from "react";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { ExerciseBrowser } from "@/components/exercise-browser";
import { NewExerciseForm } from "@/components/new-exercise-form";

export const metadata = { title: "Übungen – Eistraining" };

export default function ExercisesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Übungssammlung</h1>
        <p className="mt-1 text-slate-600">
          Alle Übungen, aus denen der Generator Trainingspläne zusammenstellt. Filtere nach Fokus und Kategorie.
        </p>
      </div>
      <Suspense fallback={<p className="text-slate-600">Übungen werden geladen …</p>}>
        <ExerciseList />
      </Suspense>
    </div>
  );
}

async function ExerciseList() {
  await connection();
  const repo = await getRepository();
  const [exercises, viewer] = await Promise.all([repo.listExercises(), repo.getViewer()]);
  const isCoach = viewer?.kind === "coach";
  return (
    <div className="space-y-5">
      {isCoach && <NewExerciseForm />}
      <ExerciseBrowser exercises={exercises} canManage={isCoach} />
    </div>
  );
}
