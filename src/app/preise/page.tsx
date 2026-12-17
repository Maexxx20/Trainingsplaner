import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getRepository } from "@/lib/data";
import { teamPlan } from "@/lib/entitlements";
import { billingEnabled } from "@/lib/billing";
import { FEATURE_TEXT, PLANS, type PlanId } from "@/lib/plans";

export const metadata: Metadata = { title: "Preise – Eistraining" };

function price(plan: PlanId) {
  const p = PLANS[plan].priceChfPerMonth;
  if (p === 0) return "Gratis";
  if (p === null) return "Preis folgt";
  return `CHF ${p.toFixed(2)} / Monat`;
}

const ROWS: { label: string; free: string; pro: string }[] = [
  { label: "An- und Abmeldungen, Anmeldeschluss", free: "✓", pro: "✓" },
  { label: "Trainingsplan per Klick (regelbasiert)", free: "✓", pro: "✓" },
  { label: "Übungsbibliothek und eigene Übungen", free: "✓", pro: "✓" },
  { label: "Kalender-Abo, CSV-Import, geteilter Plan", free: "✓", pro: "✓" },
  { label: "Vorlagen", free: `${PLANS.free.maxTemplates}`, pro: "unbegrenzt" },
  { label: FEATURE_TEXT.aiSuggestion.title, free: "–", pro: "✓" },
  { label: FEATURE_TEXT.statistics.title, free: "–", pro: "✓" },
  { label: "Teams pro Konto", free: `${PLANS.free.maxTeams}`, pro: `bis ${PLANS.pro.maxTeams}` },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="space-y-2 text-center">
        <h1 className="text-3xl font-bold tracking-tight">Preise</h1>
        <p className="text-slate-600">Für die meisten Teams reicht Gratis. Pro ist für Trainer, die mehr Zeit sparen wollen.</p>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Vergleich Gratis und Pro</caption>
          <thead>
            <tr className="border-b border-slate-200">
              <th scope="col" className="p-4 font-medium text-slate-600">Funktion</th>
              <th scope="col" className="p-4 text-center">
                <span className="block text-base font-bold">{PLANS.free.label}</span>
                <span className="font-normal text-slate-600">{price("free")}</span>
              </th>
              <th scope="col" className="bg-ice-50 p-4 text-center">
                <span className="block text-base font-bold text-ice-700">{PLANS.pro.label}</span>
                <span className="font-normal text-slate-600">{price("pro")}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ROWS.map((r) => (
              <tr key={r.label}>
                <th scope="row" className="p-4 font-normal">{r.label}</th>
                <td className="p-4 text-center">{r.free}</td>
                <td className="bg-ice-50/60 p-4 text-center font-medium">{r.pro}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Suspense fallback={null}>
        <CurrentPlan />
      </Suspense>
    </div>
  );
}

async function CurrentPlan() {
  await connection();
  const repo = await getRepository();
  const viewer = await repo.getViewer();
  const tier = viewer?.kind === "coach" ? await teamPlan(repo, viewer.teamId) : null;
  return (
    <div className="card space-y-2 p-5 text-center">
      {tier && (
        <p>
          Dein Team nutzt <strong>{PLANS[tier].label}</strong>.
        </p>
      )}
      {billingEnabled() ? null : (
        <p className="text-sm text-slate-600">
          Pro ist noch nicht buchbar. Während der Testphase schalten wir Pro auf Anfrage kostenlos frei, Kontakt siehe{" "}
          <Link href="/impressum" className="underline">Impressum</Link>.
        </p>
      )}
    </div>
  );
}
