"use client";

import { useState, useTransition } from "react";
import { rotateCalendarTokenAction } from "@/app/actions";
import { CopyField } from "./copy-field";

/** Kalender-Abo: alle Trainings automatisch im Handykalender */
export function CalendarSubscribe({ url, canRotate = false }: { url: string; canRotate?: boolean }) {
  const webcal = url.replace(/^https?:\/\//, "webcal://");
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <a href={webcal} className="btn-primary">📅 Im Kalender abonnieren</a>
      </div>
      <CopyField label="Kalender-Link" value={url} />
      <details className="text-sm text-slate-600">
        <summary className="cursor-pointer font-medium text-slate-700">So gehts auf iPhone, Android und Google</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><strong>iPhone/Mac:</strong> «Im Kalender abonnieren» antippen und bestätigen.</li>
          <li><strong>Android/Google Kalender:</strong> Link kopieren, dann auf calendar.google.com am Computer «Weitere Kalender → Per URL» wählen und einfügen.</li>
          <li><strong>Outlook:</strong> «Kalender hinzufügen → Aus dem Internet abonnieren» und Link einfügen.</li>
          <li>Neue und geänderte Trainings erscheinen automatisch (je nach App nach einigen Stunden).</li>
        </ul>
      </details>
      {canRotate && (
        <div className="text-sm text-slate-600">
          {confirm ? (
            <p>
              Der bisherige Link funktioniert danach nicht mehr, alle müssen neu abonnieren.{" "}
              <button
                type="button"
                className="font-medium text-rose-800 underline"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const r = await rotateCalendarTokenAction();
                    setMsg(r.ok ? "Neuer Link erstellt." : r.error);
                    setConfirm(false);
                  })
                }
              >
                Ja, neuen Link erstellen
              </button>{" "}
              <button type="button" className="underline" onClick={() => setConfirm(false)}>Abbrechen</button>
            </p>
          ) : (
            <button type="button" className="underline" onClick={() => setConfirm(true)}>Link erneuern (falls er in falsche Hände geraten ist)</button>
          )}
          {msg && <p role="status" className="mt-1">{msg}</p>}
        </div>
      )}
    </div>
  );
}
