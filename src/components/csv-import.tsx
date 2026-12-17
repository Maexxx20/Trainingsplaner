"use client";

import { useId, useState, useTransition } from "react";
import { importPlayersAction } from "@/app/actions";
import { CSV_TEMPLATE, MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, parsePlayerCsv, type ImportResult } from "@/lib/csv-import";

const TEMPLATE_HREF = `data:text/csv;charset=utf-8,${encodeURIComponent("\uFEFF" + CSV_TEMPLATE)}`;

export function CsvImport({ existing }: { existing: { firstName: string; lastName: string }[] }) {
  const inputId = useId();
  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  async function onFile(file: File | undefined) {
    setMessage(null);
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setPreview({ rows: [], fileError: "Die Datei ist zu gross (max. 100 KB).", validCount: 0 });
      return;
    }
    const buf = await file.arrayBuffer();
    // Excel speichert CSV oft als Windows-1252: wenn UTF-8 nicht passt, so lesen
    let text = new TextDecoder("utf-8").decode(buf);
    if (text.includes("\uFFFD")) text = new TextDecoder("windows-1252").decode(buf);
    setFileName(file.name);
    setCsv(text);
    setPreview(parsePlayerCsv(text, existing));
  }

  function reset() {
    setCsv(null);
    setPreview(null);
    setFileName("");
  }

  function submit() {
    if (!csv) return;
    startTransition(async () => {
      const r = await importPlayersAction(csv);
      if (r.ok) {
        setMessage({ ok: true, text: `${r.imported} Spieler importiert${r.skipped ? `, ${r.skipped} Zeilen übersprungen` : ""}.` });
        reset();
      } else {
        setMessage({ ok: false, text: r.error });
      }
    });
  }

  const errors = preview?.rows.filter((r) => !r.player).length ?? 0;

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        Bestehende Liste aus Excel oder dem Clubprogramm übernehmen. Spalten: <strong>Name</strong>, optional <strong>Rolle</strong>{" "}
        (Feldspieler/Goalie), <strong>E-Mail</strong> und <strong>Nummer</strong>. Höchstens {MAX_IMPORT_ROWS} Zeilen.{" "}
        <a href={TEMPLATE_HREF} download="spielerliste-vorlage.csv" className="font-medium text-ice-700 underline">
          Vorlage herunterladen
        </a>
      </p>
      <div>
        <label htmlFor={inputId} className="label">CSV-Datei wählen</label>
        <input
          id={inputId}
          type="file"
          accept=".csv,text/csv,text/plain"
          onChange={(e) => onFile(e.target.files?.[0])}
          className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border file:border-slate-300 file:bg-white file:px-4 file:font-semibold file:text-slate-700 hover:file:bg-slate-50"
        />
      </div>

      {message && (
        <p role="status" className={`rounded-xl px-3 py-2 text-sm ${message.ok ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"}`}>
          {message.text}
        </p>
      )}

      {preview?.fileError && (
        <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-900">{preview.fileError}</p>
      )}

      {preview && !preview.fileError && (
        <div className="space-y-3">
          <p className="text-sm" role="status">
            <strong>{fileName}</strong>: {preview.validCount} von {preview.rows.length} Zeilen bereit
            {errors > 0 && <>, {errors} mit Fehlern (werden übersprungen)</>}.
          </p>
          <div className="max-h-80 overflow-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Vorschau des Imports</caption>
              <thead className="sticky top-0 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th scope="col" className="px-2 py-2">Zeile</th>
                  <th scope="col" className="px-2 py-2">Name</th>
                  <th scope="col" className="hidden px-2 py-2 sm:table-cell">Rolle</th>
                  <th scope="col" className="hidden px-2 py-2 sm:table-cell">E-Mail</th>
                  <th scope="col" className="px-2 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.rows.map((r) => (
                  <tr key={r.line} className={r.player ? "" : "bg-rose-50/60"}>
                    <td className="px-2 py-2 tabular-nums text-slate-600">{r.line}</td>
                    <td className="px-2 py-2">
                      {r.player ? (
                        <>
                          {r.player.jerseyNumber !== null && <span className="text-slate-600">#{r.player.jerseyNumber} </span>}
                          {r.player.firstName} {r.player.lastName}
                        </>
                      ) : (
                        <span className="break-all text-slate-600">{r.raw}</span>
                      )}
                    </td>
                    <td className="hidden px-2 py-2 sm:table-cell">{r.player ? (r.player.role === "goalie" ? "Goalie" : "Feldspieler") : ""}</td>
                    <td className="hidden break-all px-2 py-2 sm:table-cell">{r.player?.email ?? ""}</td>
                    <td className="px-2 py-2">
                      {r.player ? (
                        <span className="text-emerald-800">✓ OK{r.warnings.length ? ` (${r.warnings.join(" ")})` : ""}</span>
                      ) : (
                        <span className="text-rose-800">{r.errors.join(" ")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={submit} disabled={pending || preview.validCount === 0}>
              {pending ? "Importiere …" : `${preview.validCount} Spieler importieren`}
            </button>
            <button type="button" className="btn-ghost" onClick={reset} disabled={pending}>Abbrechen</button>
          </div>
        </div>
      )}
      <p className="text-xs text-slate-600">E-Mail-Adressen sehen nur Trainer. Importierte Spieler haben noch kein Konto; sie können später per Teamcode beitreten.</p>
    </div>
  );
}
