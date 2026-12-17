"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { loadOfflinePlan, OFFLINE_PLAN_KEY, type OfflinePlan } from "@/lib/offline-plan";

// localStorage als externe Quelle lesen (kein setState im Effect, kein Hydration-Mismatch).
let cache: { raw: string | null; plan: OfflinePlan | null } = { raw: null, plan: null };
function snapshot(): OfflinePlan | null {
  const raw = localStorage.getItem(OFFLINE_PLAN_KEY);
  if (raw !== cache.raw) cache = { raw, plan: loadOfflinePlan() };
  return cache.plan;
}
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function OfflinePlanView() {
  const plan = useSyncExternalStore(subscribe, snapshot, () => undefined);
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);

  if (plan === undefined) return <p className="text-slate-600">Plan wird geladen …</p>;

  return (
    <div className="space-y-4">
      {!online && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Kein Empfang. Du siehst den zuletzt auf diesem Gerät gespeicherten Plan.
        </p>
      )}
      {!plan ? (
        <div className="card p-8 text-center text-slate-600">
          <p className="font-semibold text-slate-800">Noch kein Plan auf diesem Gerät</p>
          <p className="mt-1 text-sm">
            Sobald du einen Trainingsplan speicherst oder öffnest, liegt er hier auch ohne Empfang bereit.
          </p>
          {online && (
            <Link href="/trainer" className="btn-primary mt-4">
              Zu den Trainings
            </Link>
          )}
        </div>
      ) : (
        <>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{plan.title}</h1>
            <p className="text-sm text-slate-600">{plan.subtitle}</p>
            <p className="mt-1 text-xs text-slate-600">
              Gespeichert am {new Date(plan.savedAt).toLocaleString("de-CH", { dateStyle: "short", timeStyle: "short" })}
            </p>
          </div>
          <ol className="space-y-3">
            {plan.items.map((item, i) => (
              <li key={i} className="card print-avoid-break flex overflow-hidden">
                <div className="flex w-20 shrink-0 flex-col items-center justify-center border-r border-slate-100 bg-slate-50 px-2 py-3 text-center">
                  <span className="text-lg font-bold tabular-nums">{item.from}</span>
                  <span className="text-xs text-slate-600">{item.minutes} Min.</span>
                </div>
                <div className="min-w-0 flex-1 p-3 sm:p-4">
                  <p className="text-lg font-semibold leading-snug">{item.name}</p>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-600">
                    {item.category} · {item.area} · bis {item.to}
                  </p>
                  <p className="mt-1 text-base text-slate-700">{item.description}</p>
                </div>
              </li>
            ))}
          </ol>
          {online && (
            <Link href={`/trainer/trainings/${plan.trainingId}/plan`} className="no-print text-sm font-medium text-ice-700 hover:underline">
              Plan bearbeiten
            </Link>
          )}
        </>
      )}
    </div>
  );
}
