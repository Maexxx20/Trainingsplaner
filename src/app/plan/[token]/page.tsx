import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { AREA_LABELS, CATEGORY_LABELS, FOCUS_LABELS } from "@/lib/labels";
import { formatDateLong } from "@/lib/time";
import { PrintButton } from "@/components/print-button";

export const metadata: Metadata = { title: "Trainingsplan – Eistraining", robots: { index: false, follow: false } };

export default function SharedPlanPage({ params }: PageProps<"/plan/[token]">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Plan wird geladen …</p>}>
      <SharedPlanView params={params} />
    </Suspense>
  );
}

function clock(start: string, plusMinutes: number) {
  const [h, m] = start.split(":").map(Number);
  const t = h * 60 + m + plusMinutes;
  return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

async function SharedPlanView({ params }: { params: PageProps<"/plan/[token]">["params"] }) {
  await connection();
  const { token } = await params;
  if (!/^[a-z0-9]{24,64}$/i.test(token)) notFound();
  const shared = await (await getRepository()).getSharedPlan(token);
  if (!shared) notFound();
  const { training, plan, items } = shared;

  return (
    <article className="mx-auto max-w-3xl space-y-5">
      <header className="space-y-1">
        <p className="text-sm font-medium text-ice-700">{[shared.clubName, shared.teamName].filter(Boolean).join(" · ")}</p>
        <h1 className="text-2xl font-bold tracking-tight">Trainingsplan {formatDateLong(training.date, shared.timezone)}</h1>
        <p className="text-slate-600">
          {training.startTime} Uhr · {plan.iceTimeMinutes} Min. Eiszeit · Fokus {FOCUS_LABELS[plan.focus]} · {plan.fieldPlayers} Feldspieler,{" "}
          {plan.goalies} {plan.goalies === 1 ? "Goalie" : "Goalies"}
          {training.location ? ` · ${training.location}` : ""}
        </p>
        <p className="no-print text-sm text-slate-600">Nur zum Lesen. Änderungen macht der Haupttrainer in der App.</p>
      </header>
      <div className="no-print"><PrintButton /></div>
      <ol className="space-y-3">
        {items.map((it, i) => (
          <li key={`${it.exercise.id}-${i}`} className="card flex overflow-hidden">
            <div className="flex w-20 shrink-0 flex-col items-center justify-center border-r border-slate-200 bg-ice-50 px-2 py-3 text-center">
              <span className="font-semibold tabular-nums">{clock(training.startTime, it.startMinute)}</span>
              <span className="text-xs text-slate-600">{it.durationMinutes} Min.</span>
            </div>
            <div className="min-w-0 flex-1 p-3 sm:p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-600">
                {CATEGORY_LABELS[it.exercise.category]} · {AREA_LABELS[it.exercise.area]}
              </p>
              <h2 className="font-semibold">{it.exercise.name}</h2>
              <p className="mt-1 text-sm text-slate-700">{it.exercise.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </article>
  );
}
