import { Suspense } from "react";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { ExerciseBrowser } from "@/components/exercise-browser";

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
      <Suspense fallback={<p className="text-slate-500">Übungen werden geladen …</p>}>
        <ExerciseList />
      </Suspense>
    </div>
  );
}

async function ExerciseList() {
  await connection();
  const exercises = await getRepository().listExercises();
  return <ExerciseBrowser exercises={exercises} />;
}
