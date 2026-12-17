import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { playerName, summarizeAttendance } from "@/lib/attendance";
import { formatDateLong, formatRelative, isRegistrationOpen, registrationDeadline } from "@/lib/time";
import { FOCUS_LABELS } from "@/lib/labels";
import type { Player } from "@/lib/types";
import { AttendanceToggle } from "@/components/attendance-toggle";
import { DeadlineBadge } from "@/components/training-info";
import { LiveRefresh } from "@/components/live-refresh";
import { NotSignedIn } from "@/components/not-signed-in";
import { DeleteTraining } from "@/components/delete-training";
import { buildReminderEmail } from "@/lib/reminders";
import { requestSiteUrl } from "@/lib/site-url";

export const metadata = { title: "Training – Eistraining" };

export default function TrainingDetailPage({ params }: PageProps<"/trainer/trainings/[id]">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Training wird geladen …</p>}>
      <TrainingDetail params={params} />
    </Suspense>
  );
}

async function TrainingDetail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const repo = await getRepository();
  const viewer = await repo.getViewer();
  if (viewer?.kind !== "coach") return <NotSignedIn need="coach" />;
  const training = await repo.getTraining(id);
  if (!training || training.teamId !== viewer.teamId) notFound();

  const team = await repo.getTeam(viewer.teamId);
  const tz = team?.timezone ?? "Europe/Zurich";
  const [players, attendance, plan] = await Promise.all([
    repo.listPlayers(viewer.teamId),
    repo.listAttendance([training.id]),
    repo.getPlan(training.id),
  ]);
  const s = summarizeAttendance(training, players, attendance);
  const now = new Date();
  const open = isRegistrationOpen(training, now, tz);

  return (
    <div className="space-y-6">
      <LiveRefresh />
      <Link href="/trainer" className="text-sm font-medium text-ice-700 hover:underline">← Alle Trainings</Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{formatDateLong(training.date, tz)}</h1>
          <p className="mt-1 text-slate-600">
            {training.startTime} Uhr · {training.iceTimeMinutes} Min. Eiszeit
            {training.location ? ` · ${training.location}` : ""} · Fokus {FOCUS_LABELS[training.focus]}
            {training.seriesId ? " · wöchentlich" : ""}
          </p>
        </div>
        <DeadlineBadge open={open} relative={formatRelative(registrationDeadline(training, tz), now)} />
      </div>

      <section className="card p-5" aria-live="polite">
        <p className="text-sm font-medium text-slate-600">
          {open ? "Stand jetzt (Anmeldungen laufen noch)" : "Definitiv (Anmeldeschluss vorbei)"}
        </p>
        <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          <span className="text-ice-700">{s.skatersYes.length}</span> Feldspieler,{" "}
          <span className="text-ice-700">{s.goaliesYes.length}</span> {s.goaliesYes.length === 1 ? "Goalie" : "Goalies"} angemeldet
        </p>
        <p className="mt-2 text-sm text-slate-600">
          {s.declined.length} abgemeldet · {s.pending.length} noch nicht gemeldet
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/trainer/trainings/${training.id}/plan`} className="btn-primary">
            {plan ? "Gespeicherten Plan öffnen" : "Trainingsplan erstellen"}
          </Link>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <PlayerList title="Angemeldet: Feldspieler" players={s.skatersYes} tone="yes" />
        <PlayerList title="Angemeldet: Goalies" players={s.goaliesYes} tone="yes" empty="Noch kein Goalie angemeldet." />
        <PlayerList
          title="Noch nicht gemeldet"
          players={s.pending}
          tone="pending"
          empty="Alle haben geantwortet."
          trainingId={training.id}
        />
        <PlayerList title="Abgemeldet" players={s.declined} tone="no" empty="Niemand hat abgesagt." trainingId={training.id} />
      </div>

      <details className="card p-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-700">
          Anmeldungen von Hand korrigieren
        </summary>
        <p className="mt-2 text-sm text-slate-600">
          Als Trainer kannst du auch nach dem Anmeldeschluss Spieler an- oder abmelden, z. B. nach einem Anruf.
        </p>
        <ul className="mt-3 divide-y divide-slate-100">
          {[...players]
            .sort((a, b) => a.lastName.localeCompare(b.lastName, "de"))
            .map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-sm">
                  {playerName(p)} {p.role === "goalie" && <span className="text-slate-600">(Goalie)</span>}
                </span>
                <AttendanceToggle
                  trainingId={training.id}
                  playerId={p.id}
                  status={s.statusByPlayer.get(p.id) ?? null}
                  locked={false}
                  compact
                />
              </li>
            ))}
        </ul>
      </details>

      {open && s.pending.length > 0 && team && (
        <ReminderPreview
          pending={s.pending.length}
          email={buildReminderEmail(
            { teamName: team.name, date: training.date, startTime: training.startTime, location: training.location, focus: training.focus, firstName: s.pending[0].firstName },
            await requestSiteUrl(),
          )}
        />
      )}

      <details className="card p-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-700">Training löschen</summary>
        <div className="mt-3">
          <DeleteTraining trainingId={training.id} inSeries={!!training.seriesId} />
        </div>
      </details>
    </div>
  );
}

function ReminderPreview({ pending, email }: { pending: number; email: { subject: string; text: string } }) {
  return (
    <details className="card p-4">
      <summary className="cursor-pointer text-sm font-semibold text-slate-700">E-Mail-Erinnerung (Vorschau)</summary>
      <p className="mt-2 text-sm text-slate-600">
        Am Vortag gegen 17 Uhr erhalten Spieler, die noch nicht geantwortet haben, diese Erinnerung ({pending}{" "}
        {pending === 1 ? "Person" : "Personen"} ohne Antwort, sofern eine E-Mail-Adresse bekannt ist). Der Versand ist
        vorbereitet, aber noch nicht eingeschaltet.
      </p>
      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
        <p className="font-semibold">Betreff: {email.subject}</p>
        <pre className="mt-2 whitespace-pre-wrap font-sans text-slate-700">{email.text}</pre>
      </div>
    </details>
  );
}

function PlayerList({
  title,
  players,
  tone,
  empty = "Niemand.",
}: {
  title: string;
  players: Player[];
  tone: "yes" | "no" | "pending";
  empty?: string;
  trainingId?: string;
}) {
  const dot = tone === "yes" ? "bg-emerald-500" : tone === "no" ? "bg-slate-400" : "bg-amber-400";
  return (
    <section className="card p-4">
      <h2 className="flex items-center justify-between text-sm font-semibold text-slate-700">
        {title}
        <span className="chip border-slate-200 bg-slate-50 text-slate-600">{players.length}</span>
      </h2>
      {players.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {players.map((p) => (
            <li key={p.id} className="flex items-center gap-2 text-sm text-slate-800">
              <span aria-hidden className={`h-2 w-2 rounded-full ${dot}`} />
              {p.jerseyNumber !== null && <span className="w-7 text-right tabular-nums text-slate-500">#{p.jerseyNumber}</span>}
              {playerName(p)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
