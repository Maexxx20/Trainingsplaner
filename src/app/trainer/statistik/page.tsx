import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { participation } from "@/lib/stats";
import { ROLE_LABELS } from "@/lib/labels";
import { addDays, toZoned } from "@/lib/time";
import { NotSignedIn } from "@/components/not-signed-in";
import { EmptyState } from "@/components/empty-state";
import { ProHint } from "@/components/pro-hint";
import { teamPlan } from "@/lib/entitlements";
import { hasFeature } from "@/lib/plans";

export const metadata = { title: "Statistik – Eistraining" };

const PERIODS = [4, 8, 12] as const;

export default function StatsPage({ searchParams }: PageProps<"/trainer/statistik">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Statistik wird geladen …</p>}>
      <Stats searchParams={searchParams} />
    </Suspense>
  );
}

async function Stats({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const sp = await searchParams;
  const weeks = PERIODS.find((p) => String(p) === sp.wochen) ?? 8;
  const repo = await getRepository();
  const viewer = await repo.getViewer();
  if (viewer?.kind !== "coach") return <NotSignedIn need="coach" />;
  if (!hasFeature(await teamPlan(repo, viewer.teamId), "statistics")) return <StatsTeaser />;

  const team = await repo.getTeam(viewer.teamId);
  const tz = team?.timezone ?? "Europe/Zurich";
  const now = new Date();
  const today = toZoned(now, tz).date;
  const [trainings, players] = await Promise.all([
    repo.listTrainings(viewer.teamId, { from: addDays(today, -weeks * 7 - 1), to: today }),
    repo.listPlayers(viewer.teamId),
  ]);
  const attendance = await repo.listAttendance(trainings.map((t) => t.id));
  const s = participation(trainings, players, attendance, { now, weeks, timeZone: tz });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-ice-700">{[team?.clubName, team?.name].filter(Boolean).join(" · ")}</p>
        <h1 className="text-2xl font-bold tracking-tight">Trainingsbeteiligung</h1>
        <p className="mt-1 text-slate-600">Wie oft war jemand angemeldet? Gezählt werden vergangene Trainings.</p>
      </div>

      <nav className="flex gap-2" aria-label="Zeitraum">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={`/trainer/statistik?wochen=${p}`}
            aria-current={p === weeks ? "page" : undefined}
            className={`chip px-3 py-1.5 text-sm ${p === weeks ? "border-ice-600 bg-ice-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
          >
            {p} Wochen
          </Link>
        ))}
      </nav>

      {s.trainings.length === 0 ? (
        <EmptyState title="Noch keine vergangenen Trainings">
          Sobald Trainings stattgefunden haben, siehst du hier, wer wie oft dabei war.
        </EmptyState>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <Kpi value={String(s.trainings.length)} label="Trainings" />
            <Kpi value={`${s.teamPercent} %`} label="Beteiligung im Schnitt" />
            <Kpi value={s.avgSkaters.toLocaleString("de-CH")} label="Feldspieler pro Training" />
            <Kpi value={s.avgGoalies.toLocaleString("de-CH")} label="Goalies pro Training" />
          </section>

          <section className="card p-4 sm:p-5">
            <ul className="space-y-3">
              {s.players.map((r) => (
                <li key={r.player.id} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="font-medium text-slate-800">
                        {r.player.firstName} {r.player.lastName}
                      </span>
                      <span className="ml-2 text-xs text-slate-600">{ROLE_LABELS[r.player.role]}</span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-slate-900">{r.percent} %</span>
                  </div>
                  <div
                    className="h-2.5 overflow-hidden rounded-full bg-slate-100"
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={r.percent}
                    aria-label={`Beteiligung ${r.player.firstName} ${r.player.lastName}`}
                  >
                    <div
                      className={`h-full rounded-full ${r.percent >= 75 ? "bg-emerald-500" : r.percent >= 50 ? "bg-ice-500" : "bg-amber-500"}`}
                      style={{ width: `${r.percent}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-600">
                    {r.yes} dabei · {r.no} abgemeldet{r.unanswered ? ` · ${r.unanswered} ohne Antwort` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </section>
          <p className="text-xs text-slate-600">
            Ohne Antwort zählt als nicht dabei. Neu beigetretene Spieler werden über den ganzen Zeitraum gerechnet.
          </p>
        </>
      )}
    </div>
  );
}

function Kpi({ value, label }: { value: string; label: string }) {
  return (
    <div className="card px-3 py-3 text-center">
      <p className="text-xl font-bold text-ice-700 sm:text-2xl">{value}</p>
      <p className="text-xs text-slate-600">{label}</p>
    </div>
  );
}

/** Gratis: Vorschau statt Statistik, ohne zu drängen */
function StatsTeaser() {
  const sample = [
    ["Spieler A", 92],
    ["Spieler B", 78],
    ["Spieler C", 64],
    ["Spieler D", 41],
  ] as const;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Statistik</h1>
        <p className="mt-1 text-slate-600">Wer kommt wie oft? Trainingsbeteiligung pro Spieler über 4, 8 oder 12 Wochen.</p>
      </div>
      <ProHint feature="statistics" />
      <div className="card space-y-3 p-5" aria-hidden>
        <p className="text-sm font-medium text-slate-600">Beispiel</p>
        {sample.map(([name, pct]) => (
          <div key={name} className="flex items-center gap-3 text-sm">
            <span className="w-24 shrink-0 text-slate-700">{name}</span>
            <span className="h-2.5 flex-1 rounded-full bg-slate-100">
              <span className="block h-2.5 rounded-full bg-ice-500/60" style={{ width: `${pct}%` }} />
            </span>
            <span className="w-10 text-right tabular-nums text-slate-600">{pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
