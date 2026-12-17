import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="space-y-4 pt-2">
        <p className="text-sm font-semibold text-ice-700">Für Amateur-Eishockeyclubs</p>
        <h1 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
          Wer kommt ins Training, und was trainieren wir? Beides an einem Ort.
        </h1>
        <p className="max-w-2xl text-lg text-slate-600">
          Spieler melden sich mit einem Tipp an oder ab. Zwei Stunden vor Beginn steht fest, wie viele Feldspieler und
          Goalies auf dem Eis sind. Daraus erstellt die App einen Trainingsplan, Übung für Übung, passend zu Eiszeit,
          Fokus und Gruppe.
        </p>
        <Suspense fallback={null}>
          <StartButtons />
        </Suspense>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Feature title="1. Anmelden" text="Kommende Trainings auf dem Handy, Anmelden oder Abmelden mit einem Tipp. Nach dem Anmeldeschluss ist die Liste gesperrt." />
        <Feature title="2. Zählen" text="Der Trainer sieht live, wie viele Feldspieler und Goalies dabei sind und wer sich noch nicht gemeldet hat." />
        <Feature title="3. Plan erstellen" text="Eiszeit und Fokus wählen, die App baut den Plan: Aufwärmen, Hauptteil, Spielform. Jede Übung lässt sich tauschen oder verschieben." />
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">So funktioniert der Generator</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li>Nur Übungen, die zur Anzahl Feldspieler und Goalies passen. Ohne Goalie gibt es nur Übungen ohne Goalie.</li>
          <li>Aufwärmen am Anfang, Spielform am Schluss, ab 50 Minuten noch ein kurzer Ausklang.</li>
          <li>Der Hauptteil richtet sich nach dem Fokus: Passspiel, Spielaufbau, Abschluss, Powerplay/Boxplay, Skating, Goalie-lastig oder gemischt.</li>
          <li>Die Minuten ergeben genau die Eiszeit, keine Übung kommt doppelt, nie drei harte Übungen hintereinander.</li>
          <li>„Neu generieren“ liefert einen anderen, ebenso gültigen Plan.</li>
        </ul>
      </section>
    </div>
  );
}

async function StartButtons() {
  await connection();
  const repo = getRepository();
  const [viewer, user] = await Promise.all([repo.getViewer(), repo.getCurrentUser()]);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {viewer?.kind === "coach" && <Link href="/trainer" className="btn-primary">Zu den Trainings</Link>}
        {viewer?.kind === "player" && <Link href="/trainings" className="btn-primary">Zu meinen Trainings</Link>}
        {!viewer && user && <Link href="/start" className="btn-primary">Team erstellen oder beitreten</Link>}
        {!viewer && !user && <Link href="/login?next=/start" className="btn-primary">Team erstellen</Link>}
        <Link href="/uebungen" className="btn-secondary">Übungssammlung ansehen</Link>
      </div>
      {repo.source === "mock" && (
        <p className="text-sm text-slate-500">
          Demo-Modus: Oben rechts zwischen Trainer und Spielern wechseln. Die Daten sind Beispieldaten.
        </p>
      )}
    </div>
  );
}

function Feature({ title, text }: { title: string; text: string }) {
  return (
    <div className="card p-5">
      <h3 className="font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">{text}</p>
    </div>
  );
}
