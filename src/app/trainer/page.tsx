import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getRepository, isSandbox } from "@/lib/data";
import { DemoTour } from "@/components/demo-tour";
import { summarizeAttendance } from "@/lib/attendance";
import { addDays, formatRelative, isRegistrationOpen, registrationDeadline, toZoned, trainingStart } from "@/lib/time";
import { DeadlineBadge, TrainingInfo } from "@/components/training-info";
import { EmptyState } from "@/components/empty-state";
import { NotSignedIn } from "@/components/not-signed-in";
import { NewTrainingForm } from "@/components/new-training-form";

export const metadata = { title: "Trainings – Eistraining" };

export default function TrainerPage() {
  return (
    <Suspense fallback={<p className="text-slate-600">Trainings werden geladen …</p>}>
      <TrainerOverview />
    </Suspense>
  );
}

async function TrainerOverview() {
  await connection();
  const repo = await getRepository();
  const viewer = await repo.getViewer();
  if (viewer?.kind !== "coach") return <NotSignedIn need="coach" />;

  const team = await repo.getTeam(viewer.teamId);
  const tz = team?.timezone ?? "Europe/Zurich";
  const now = new Date();
  const today = toZoned(now, tz).date;
  const all = await repo.listTrainings(viewer.teamId, { from: addDays(today, -14) });
  const isPast = (t: (typeof all)[number]) =>
    trainingStart(t, tz).getTime() + t.iceTimeMinutes * 60_000 < now.getTime();
  const upcoming = all.filter((t) => !isPast(t));
  const past = all.filter(isPast).reverse();
  const [players, attendance] = await Promise.all([
    repo.listPlayers(viewer.teamId),
    repo.listAttendance(all.map((t) => t.id)),
  ]);
  const plans = await Promise.all(upcoming.map((t) => repo.getPlan(t.id)));

  return (
    <div className="space-y-8">
      {isSandbox(repo) && <DemoTour nextTrainingId={upcoming[0]?.id ?? null} playerUserId="u-p-3" />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-ice-700">{[team?.clubName, team?.name].filter(Boolean).join(" · ")}</p>
          <h1 className="text-2xl font-bold tracking-tight">Trainings</h1>
          <p className="mt-1 text-slate-600">{players.length} Spieler im Kader. Wähle ein Training für Teilnehmer und Plan.</p>
        </div>
        <NewTrainingForm defaultDate={addDays(today, 7)} />
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">Kommende Trainings</h2>
        {upcoming.length === 0 ? (
          <EmptyState title="Noch keine Trainings geplant">Erfasse oben das nächste Training.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {upcoming.map((t, i) => {
              const s = summarizeAttendance(t, players, attendance);
              const open = isRegistrationOpen(t, now, tz);
              return (
                <li key={t.id}>
                  <Link
                    href={`/trainer/trainings/${t.id}`}
                    className="card block p-4 transition-shadow hover:shadow-md sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <TrainingInfo training={t} timezone={tz} />
                      <DeadlineBadge open={open} relative={formatRelative(registrationDeadline(t, tz), now)} />
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2 text-center sm:max-w-md">
                      <Stat value={s.skatersYes.length} label="Feldspieler" />
                      <Stat value={s.goaliesYes.length} label={s.goaliesYes.length === 1 ? "Goalie" : "Goalies"} />
                      <Stat value={s.pending.length} label="offen" muted />
                    </div>
                    <p className="mt-3 text-sm font-medium text-ice-700">
                      {plans[i] ? "Plan gespeichert · ansehen →" : "Teilnehmer ansehen und Plan erstellen →"}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">Vergangene Trainings</h2>
          <ul className="card divide-y divide-slate-100">
            {past.map((t) => {
              const s = summarizeAttendance(t, players, attendance);
              return (
                <li key={t.id}>
                  <Link href={`/trainer/trainings/${t.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
                    <span className="text-sm text-slate-700">
                      {t.date.split("-").reverse().join(".")} · {t.startTime}
                    </span>
                    <span className="text-sm text-slate-600">
                      {s.skatersYes.length} FS · {s.goaliesYes.length} G
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function Stat({ value, label, muted = false }: { value: number; label: string; muted?: boolean }) {
  return (
    <div className={`rounded-xl px-2 py-2 ${muted ? "bg-slate-50" : "bg-ice-50"}`}>
      <div className={`text-2xl font-bold ${muted ? "text-slate-600" : "text-ice-700"}`}>{value}</div>
      <div className="text-xs text-slate-600">{label}</div>
    </div>
  );
}
