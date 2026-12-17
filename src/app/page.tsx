import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getRepository, isSandbox } from "@/lib/data";
import { EXERCISES } from "../../data/exercises";
import { PLANS } from "@/lib/plans";
import { CoachMock, PlanMock, PlayerMock, SettingsMock } from "@/components/landing";

export default function Home() {
  return (
    <div className="space-y-20 sm:space-y-28">
      {/* Hero */}
      <section className="grid items-center gap-10 pt-2 md:grid-cols-[1.15fr_1fr]">
        <div className="space-y-5">
          <p className="text-sm font-semibold text-ice-700">Trainingsplaner für Amateur-Eishockeyteams</p>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Wer kommt? Was trainieren wir? <span className="text-ice-600">Fertig.</span>
          </h1>
          <p className="max-w-xl text-lg text-slate-600">
            Spieler melden sich mit einem Tipp an. Du siehst, wie viele Feldspieler und Goalies aufs Eis kommen, und
            bekommst in Sekunden einen Trainingsplan, der genau dazu passt.
          </p>
          <Suspense fallback={<CtaFallback />}>
            <StartButtons />
          </Suspense>
          <p className="text-sm text-slate-600">Kostenlos ausprobieren · Keine App aus dem Store nötig · Läuft auf jedem Handy</p>
        </div>
        <PlayerMock />
      </section>

      <Step
        n={1}
        title="Wer kommt?"
        text="Jeder Spieler sieht die nächsten Trainings und meldet sich mit einem Tipp an oder ab. Zwei Stunden vor Beginn ist Anmeldeschluss. Du siehst live, wie viele Feldspieler und Goalies dabei sind und wer sich noch nicht gemeldet hat. Kein Nachfragen im Gruppenchat mehr."
        points={["Beitreten per Link oder Teamcode", "Name und Position, fertig", "Anmeldeschluss automatisch"]}
        mock={<CoachMock />}
      />

      <Step
        n={2}
        title="Welches Training passt?"
        text="Neun Spieler ohne Goalie brauchen ein anderes Training als zwanzig mit zwei Goalies. Du wählst Eiszeit und Fokus, die App nimmt nur Übungen, die zur Gruppe passen. Auf Wunsch schlägt eine KI einen Plan vor, zum Beispiel locker vor dem Match."
        points={[`${EXERCISES.length} eigene Übungen mit Beschreibung`, "Fokus: Passspiel, Abschluss, Powerplay und mehr", "Ohne Goalie nur Übungen ohne Goalie"]}
        mock={<SettingsMock />}
        reverse
      />

      <Step
        n={3}
        title="Fertiger Plan in Sekunden"
        text="Aufwärmen, Hauptteil, Spielform. Die Minuten ergeben genau die Eiszeit, keine Übung kommt doppelt, nie drei harte Übungen hintereinander. Jede Übung lässt sich tauschen, verschieben oder verlängern. An der Bande liest du den Plan gross auf dem Handy, auch ohne Empfang."
        points={["Neu generieren für eine andere Variante", "Drucken oder Bandenansicht", "Offline lesbar"]}
        mock={<PlanMock />}
      />

      {/* Preise */}
      <section className="mx-auto max-w-3xl space-y-5 text-center" aria-labelledby="preise">
        <h2 id="preise" className="text-2xl font-bold tracking-tight">Preise</h2>
        <div className="grid gap-4 text-left sm:grid-cols-2">
          <div className="card space-y-2 p-6">
            <p className="text-lg font-bold">{PLANS.free.label}</p>
            <p className="text-slate-600">Ein Team, An- und Abmeldungen, Trainingspläne per Klick, {PLANS.free.maxTemplates} Vorlagen.</p>
            <p className="font-semibold">Kostenlos</p>
          </div>
          <div className="card space-y-2 border-ice-200 bg-ice-50 p-6">
            <p className="text-lg font-bold text-ice-700">{PLANS.pro.label}</p>
            <p className="text-slate-700">Alles aus Gratis plus KI-Vorschlag, Statistik, unbegrenzte Vorlagen und mehrere Teams.</p>
            <p className="font-semibold">{PLANS.pro.priceChfPerMonth === null ? "Preis folgt" : `CHF ${PLANS.pro.priceChfPerMonth} / Monat`}</p>
          </div>
        </div>
        <Link href="/preise" className="inline-block font-medium text-ice-700 underline">Alle Unterschiede ansehen</Link>
      </section>

      {/* Schluss */}
      <section className="space-y-4 rounded-3xl bg-ice-600 px-6 py-10 text-center text-white sm:py-14">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Bereit fürs nächste Training?</h2>
        <p className="mx-auto max-w-lg text-ice-100">Team erstellen, Link in den Team-Chat, fertig. Dauert zwei Minuten.</p>
        <Suspense fallback={null}>
          <FinalCta />
        </Suspense>
      </section>
    </div>
  );
}

function Step({
  n,
  title,
  text,
  points,
  mock,
  reverse = false,
}: {
  n: number;
  title: string;
  text: string;
  points: string[];
  mock: React.ReactNode;
  reverse?: boolean;
}) {
  return (
    <section className="grid items-center gap-10 md:grid-cols-2" aria-labelledby={`schritt-${n}`}>
      <div className={`space-y-4 ${reverse ? "md:order-2" : ""}`}>
        <p className="flex h-9 w-9 items-center justify-center rounded-full bg-ice-100 font-bold text-ice-700">{n}</p>
        <h2 id={`schritt-${n}`} className="text-3xl font-bold tracking-tight">{title}</h2>
        <p className="text-lg text-slate-600">{text}</p>
        <ul className="space-y-2">
          {points.map((p) => (
            <li key={p} className="flex gap-2 text-slate-700">
              <span className="text-ice-600" aria-hidden>✓</span> {p}
            </li>
          ))}
        </ul>
      </div>
      <div className={reverse ? "md:order-1" : ""}>{mock}</div>
    </section>
  );
}

function CtaFallback() {
  return (
    <div className="flex flex-wrap gap-2">
      <a href="/demo" className="btn-primary px-6">▶ Live ausprobieren</a>
    </div>
  );
}

async function getStartTarget() {
  await connection();
  const repo = await getRepository();
  const [viewer, user] = await Promise.all([repo.getViewer(), repo.getCurrentUser()]);
  return { repo, viewer, createHref: user || repo.source === "mock" ? "/start" : "/login?next=/start" };
}

async function StartButtons() {
  const { repo, viewer, createHref } = await getStartTarget();
  const sandbox = isSandbox(repo);
  const home = viewer?.kind === "player" ? "/trainings" : "/trainer";
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {sandbox ? (
          <Link href={home} className="btn-primary px-6">Zurück zur Demo</Link>
        ) : (
          <a href="/demo" className="btn-primary px-6">▶ Live ausprobieren</a>
        )}
        {!sandbox && viewer && <Link href={home} className="btn-secondary">Zu meinen Trainings</Link>}
        {!sandbox && !viewer && <Link href={createHref} className="btn-secondary">Team erstellen</Link>}
        <Link href="/uebungen" className="btn-ghost">Übungen ansehen</Link>
      </div>
      {!sandbox && (
        <p className="text-sm text-slate-600">
          «Live ausprobieren» öffnet ein Beispielteam mit 20 Spielern und Trainings. Ohne Anmeldung, nichts wird gespeichert.
        </p>
      )}
      {repo.source === "mock" && !sandbox && (
        <p className="text-sm text-slate-600">
          Demo-Modus: Oben rechts zwischen Trainer, Spielern und „Neue Person“ wechseln. Alle Daten sind Beispieldaten.
        </p>
      )}
    </div>
  );
}

async function FinalCta() {
  const { viewer, createHref } = await getStartTarget();
  const href = viewer?.kind === "coach" ? "/trainer" : viewer?.kind === "player" ? "/trainings" : createHref;
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <a href="/demo" className="btn inline-flex bg-white px-6 text-ice-700 hover:bg-ice-50">▶ Live ausprobieren</a>
      <Link href={href} className="btn inline-flex border border-white/70 px-6 text-white hover:bg-white/10">
        {viewer ? "Zu meinen Trainings" : "Team erstellen"}
      </Link>
    </div>
  );
}
