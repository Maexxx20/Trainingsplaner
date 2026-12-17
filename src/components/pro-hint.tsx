import Link from "next/link";
import { FEATURE_TEXT, type Feature } from "@/lib/plans";

/** Freundlicher Hinweis, wenn eine Pro-Funktion angeklickt wird. Erscheint nur auf Klick, lässt sich schliessen. */
export function ProHint({ feature, onClose, extra }: { feature: Feature; onClose?: () => void; extra?: string }) {
  const f = FEATURE_TEXT[feature];
  return (
    <div role="status" className="no-print flex items-start gap-3 rounded-xl border border-ice-200 bg-ice-50 p-3 text-sm">
      <span aria-hidden className="mt-0.5">✨</span>
      <div className="min-w-0 flex-1">
        <p>
          <strong>{f.title}</strong> gehört zu <strong>Pro</strong>. {f.text}
          {extra ? ` ${extra}` : ""}
        </p>
        <p className="mt-1">
          <Link href="/preise" className="font-medium text-ice-700 underline">Was Pro bietet</Link>
          <span className="text-slate-600"> · Alles andere bleibt gratis.</span>
        </p>
      </div>
      {onClose && (
        <button type="button" onClick={onClose} className="rounded-lg px-2 text-slate-600 hover:bg-white" aria-label="Hinweis schliessen">
          ✕
        </button>
      )}
    </div>
  );
}

export function ProBadge() {
  return <span className="ml-1.5 rounded-md bg-ice-100 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-ice-700">Pro</span>;
}
