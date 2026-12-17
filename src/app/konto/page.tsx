import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { DeleteAccountForm } from "@/components/delete-account-form";
import { setRemindersAction } from "@/app/actions";

export const metadata: Metadata = { title: "Mein Konto – Eistraining", robots: { index: false } };

export default function AccountPage() {
  return (
    <Suspense fallback={<p className="text-slate-600">Laden …</p>}>
      <Account />
    </Suspense>
  );
}

async function Account() {
  await connection();
  const repo = await getRepository();
  const user = await repo.getCurrentUser();
  if (!user) {
    return (
      <div className="card mx-auto max-w-md space-y-3 p-6 text-center">
        <h1 className="text-xl font-bold">Mein Konto</h1>
        <p className="text-sm text-slate-600">Bitte zuerst anmelden.</p>
        <Link href="/login?next=/konto" className="btn-primary">Anmelden</Link>
      </div>
    );
  }
  const viewer = await repo.getViewer();
  const reminders = await repo.getMyReminderSetting();
  const ownsTeam = viewer?.kind === "coach" && viewer.isOwner;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mein Konto</h1>
        <p className="mt-1 text-slate-600">
          {user.email ?? user.name ?? "Demo-Konto"}
          {viewer && <> · {viewer.kind === "coach" ? "Trainer" : "Spieler"} bei «{viewer.name}»</>}
        </p>
      </div>

      {reminders !== null && (
        <section className="card space-y-3 p-5" aria-labelledby="erinnerungen">
          <h2 id="erinnerungen" className="font-semibold">E-Mail-Erinnerungen</h2>
          <p className="text-sm text-slate-600">
            {reminders
              ? "An: Hast du dich am Vortag eines Trainings noch nicht an- oder abgemeldet, erhältst du eine kurze Erinnerung."
              : "Aus: Du erhältst keine Erinnerungen per E-Mail."}
          </p>
          <form action={setRemindersAction}>
            <input type="hidden" name="enabled" value={reminders ? "false" : "true"} />
            <button className="btn-secondary">{reminders ? "Erinnerungen ausschalten" : "Erinnerungen einschalten"}</button>
          </form>
        </section>
      )}

      <section className="card space-y-3 p-5" aria-labelledby="export">
        <h2 id="export" className="font-semibold">Meine Daten herunterladen</h2>
        <p className="text-sm text-slate-600">
          Alles, was Eistraining zu deinem Konto gespeichert hat, als JSON-Datei: Konto, Spielereinträge mit An- und Abmeldungen
          {viewer?.kind === "coach" ? ", und als Trainer die Daten deines Teams (Kader, Trainings, Pläne, Vorlagen)" : ""}.
        </p>
        <a href="/api/meine-daten" className="btn-secondary" download>Daten herunterladen (JSON)</a>
      </section>

      <section className="card space-y-3 border-rose-200 p-5" aria-labelledby="loeschen">
        <h2 id="loeschen" className="font-semibold text-rose-900">Konto löschen</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li>Dein Konto und deine Anmeldedaten werden sofort und endgültig gelöscht.</li>
          <li>Deine Spielereinträge und An- und Abmeldungen werden gelöscht.</li>
          {ownsTeam && (
            <li>
              <strong>Dein Team:</strong> Gibt es einen weiteren Trainer, übernimmt er das Team. Sonst wird das Team mit allen
              Trainings, Plänen und Spielerdaten gelöscht.
            </li>
          )}
          <li>Lade vorher deine Daten herunter, wenn du sie behalten willst.</li>
        </ul>
        <DeleteAccountForm />
      </section>
    </div>
  );
}
