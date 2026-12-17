import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { runHealthCheck, type CheckStatus } from "@/lib/health";
import type { EnvStatus } from "@/lib/env";

export const metadata: Metadata = { title: "Systemstatus – Eistraining", robots: { index: false } };

const BADGE: Record<CheckStatus | EnvStatus, { text: string; cls: string }> = {
  ok: { text: "OK", cls: "bg-emerald-100 text-emerald-800" },
  optional: { text: "Optional", cls: "bg-slate-100 text-slate-700" },
  warning: { text: "Hinweis", cls: "bg-amber-100 text-amber-900" },
  missing: { text: "Fehlt", cls: "bg-red-100 text-red-800" },
  invalid: { text: "Ungültig", cls: "bg-red-100 text-red-800" },
  error: { text: "Fehler", cls: "bg-red-100 text-red-800" },
};

function Badge({ status }: { status: CheckStatus | EnvStatus }) {
  const b = BADGE[status];
  return <span className={`inline-block shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${b.cls}`}>{b.text}</span>;
}

async function Report() {
  await connection();
  const r = await runHealthCheck();
  return (
    <div className="space-y-6">
      <div className={`card p-5 ${r.ok ? "border-emerald-300" : "border-red-300"}`} role="status">
        <p className="text-lg font-semibold">{r.ok ? "✓ Alles bereit" : "✗ Noch nicht bereit"}</p>
        <p className="mt-1 text-sm text-slate-600">
          Datenquelle: <strong>{r.dataSource}</strong> · geprüft {new Date(r.checkedAt).toLocaleString("de-CH", { timeZone: "Europe/Zurich" })}
        </p>
      </div>

      <section className="card p-5">
        <h2 className="font-semibold">Datenbank</h2>
        <div className="mt-2 flex items-start gap-3 text-sm"><Badge status={r.database.status} /><p>{r.database.message}</p></div>
        <h2 className="mt-5 font-semibold">KI-Vorschlag</h2>
        <div className="mt-2 flex items-start gap-3 text-sm"><Badge status={r.ai.status} /><p>{r.ai.message}</p></div>
      </section>

      <section className="card p-5">
        <h2 className="font-semibold">Umgebungsvariablen</h2>
        <p className="mt-1 text-sm text-slate-600">Es wird nur angezeigt, ob ein Wert gesetzt ist, nie der Wert selbst.</p>
        <ul className="mt-4 divide-y divide-slate-100">
          {r.env.map((c) => (
            <li key={c.name} className="py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <code className="break-all font-mono text-[13px] font-semibold">{c.name}</code>
                <Badge status={c.status} />
              </div>
              <p className="mt-1">{c.message}</p>
              <p className="mt-1 text-slate-600">{c.purpose}</p>
              <p className="mt-0.5 text-slate-600">Wo finden: {c.where}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function StatusPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">Systemstatus</h1>
      <p className="mt-1 text-sm text-slate-600">Prüft nach dem Deployment, ob alles eingerichtet ist. Anleitung: DEPLOY.md im Repository.</p>
      <div className="mt-6">
        <Suspense fallback={<p className="text-sm text-slate-600">Prüfe …</p>}>
          <Report />
        </Suspense>
      </div>
    </div>
  );
}
