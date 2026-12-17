import { Suspense } from "react";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { summarizeAttendance } from "@/lib/attendance";
import { isRegistrationOpen, registrationDeadline, formatRelative, toZoned, trainingStart } from "@/lib/time";
import { AttendanceToggle } from "@/components/attendance-toggle";
import { DeadlineBadge, TrainingInfo } from "@/components/training-info";
import { EmptyState } from "@/components/empty-state";
import { NotSignedIn } from "@/components/not-signed-in";
import { CalendarSubscribe } from "@/components/calendar-subscribe";
import { requestSiteUrl } from "@/lib/site-url";

export const metadata = { title: "Meine Trainings – Eistraining" };

export default function PlayerTrainingsPage() {
  return (
    <Suspense fallback={<p className="text-slate-600">Trainings werden geladen …</p>}>
      <PlayerTrainings />
    </Suspense>
  );
}

async function PlayerTrainings() {
  await connection();
  const repo = await getRepository();
  const viewer = await repo.getViewer();
  if (viewer?.kind !== "player") return <NotSignedIn need="player" />;

  const team = await repo.getTeam(viewer.teamId);
  const tz = team?.timezone ?? "Europe/Zurich";
  const now = new Date();
  const today = toZoned(now, tz).date;
  const trainings = (await repo.listTrainings(viewer.teamId, { from: today })).filter(
    (t) => trainingStart(t, tz).getTime() + t.iceTimeMinutes * 60_000 > now.getTime(),
  );
  const [players, attendance] = await Promise.all([
    repo.listPlayers(viewer.teamId),
    repo.listAttendance(trainings.map((t) => t.id)),
  ]);
  const me = viewer.player;
  const openCount = trainings.filter(
    (t) => isRegistrationOpen(t, now, tz) && !attendance.some((a) => a.trainingId === t.id && a.playerId === me.id),
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-ice-700">{[team?.clubName, team?.name].filter(Boolean).join(" · ")}</p>
        <h1 className="text-2xl font-bold tracking-tight">Hallo {me.firstName}</h1>
        <p className="mt-1 text-slate-600">
          {openCount > 0
            ? `Bei ${openCount === 1 ? "einem Training" : `${openCount} Trainings`} fehlt noch deine Antwort.`
            : "Du hast auf alle offenen Trainings geantwortet."}{" "}
          Anmeldeschluss ist jeweils 2 Stunden vor Trainingsbeginn.
        </p>
      </div>

      {trainings.length === 0 ? (
        <EmptyState title="Keine kommenden Trainings">
          Sobald dein Trainer ein Training erfasst, kannst du dich hier anmelden.
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {trainings.map((t) => {
            const s = summarizeAttendance(t, players, attendance);
            const mine = s.statusByPlayer.get(me.id) ?? null;
            const open = isRegistrationOpen(t, now, tz);
            return (
              <li key={t.id} className="card space-y-4 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <TrainingInfo training={t} timezone={tz} />
                  <DeadlineBadge open={open} relative={formatRelative(registrationDeadline(t, tz), now)} />
                </div>
                <p className="text-sm text-slate-600">
                  Angemeldet: <strong className="text-slate-900">{s.skatersYes.length} Feldspieler</strong>,{" "}
                  <strong className="text-slate-900">
                    {s.goaliesYes.length} {s.goaliesYes.length === 1 ? "Goalie" : "Goalies"}
                  </strong>
                </p>
                {open ? (
                  <AttendanceToggle trainingId={t.id} playerId={me.id} status={mine} locked={false} />
                ) : (
                  <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                    {mine === "yes"
                      ? "Du bist angemeldet. Bis später auf dem Eis!"
                      : mine === "no"
                        ? "Du bist abgemeldet."
                        : "Du hast dich nicht gemeldet. Änderungen sind nur noch über den Trainer möglich."}
                  </p>
                )}
                {t.notes && <p className="text-sm text-slate-600">{t.notes}</p>}
              </li>
            );
          })}
        </ul>
      )}
      {team && (
        <details className="card p-4">
          <summary className="cursor-pointer font-medium">📅 Trainings im Handykalender</summary>
          <p className="mt-2 text-sm text-slate-600">Abonnieren, dann stehen alle Trainings automatisch in deinem Kalender.</p>
          <div className="mt-3">
            <CalendarSubscribe url={`${await requestSiteUrl()}/kalender/${team.calendarToken}.ics`} />
          </div>
        </details>
      )}
    </div>
  );
}
