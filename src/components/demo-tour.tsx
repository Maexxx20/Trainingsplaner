import Link from "next/link";
import { setViewerAction } from "@/app/actions";

/** Kurze Führung in der Demo-Sandbox: in drei Klicks sehen, was die App kann. */
export function DemoTour({ nextTrainingId, playerUserId }: { nextTrainingId: string | null; playerUserId: string }) {
  return (
    <section aria-labelledby="demo-tour" className="card border-ice-200 bg-ice-50 p-4 sm:p-5">
      <h2 id="demo-tour" className="font-semibold">So funktioniert Eistraining in einer Minute</h2>
      <ol className="mt-3 grid gap-3 sm:grid-cols-3">
        <li className="rounded-xl bg-white p-3 text-sm">
          <p className="font-semibold">1 · Wer kommt?</p>
          <p className="mt-1 text-slate-600">Sieh live, wer sich angemeldet hat, getrennt nach Feldspielern und Goalies.</p>
          {nextTrainingId && (
            <Link href={`/trainer/trainings/${nextTrainingId}`} className="mt-2 inline-block font-medium text-ice-700 hover:underline">
              Nächstes Training öffnen →
            </Link>
          )}
        </li>
        <li className="rounded-xl bg-white p-3 text-sm">
          <p className="font-semibold">2 · Plan per Klick</p>
          <p className="mt-1 text-slate-600">Die App baut einen Plan, der genau zu Eiszeit und Anzahl Spielern passt.</p>
          {nextTrainingId && (
            <Link href={`/trainer/trainings/${nextTrainingId}/plan`} className="mt-2 inline-block font-medium text-ice-700 hover:underline">
              Trainingsplan erstellen →
            </Link>
          )}
        </li>
        <li className="rounded-xl bg-white p-3 text-sm">
          <p className="font-semibold">3 · Sicht der Spieler</p>
          <p className="mt-1 text-slate-600">So melden sich deine Spieler mit einem Tipp an oder ab.</p>
          <form action={setViewerAction}>
            <input type="hidden" name="viewer" value={playerUserId} />
            <input type="hidden" name="redirectTo" value="/trainings" />
            <button className="mt-2 font-medium text-ice-700 hover:underline">Als Spieler ansehen →</button>
          </form>
        </li>
      </ol>
    </section>
  );
}
