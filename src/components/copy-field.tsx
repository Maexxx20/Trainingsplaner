"use client";

import { useId, useState } from "react";

export function CopyField({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="flex gap-2">
        <input id={id} readOnly value={value} className={`input min-w-0 ${mono ? "font-mono tracking-widest" : "text-sm"}`} onFocus={(e) => e.target.select()} />
        <button
          type="button"
          className="btn-secondary shrink-0"
          aria-label={copied ? `${label} kopiert` : `${label} kopieren`}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              /* Zwischenablage nicht verfügbar: Feld ist markierbar */
            }
          }}
        >
          {copied ? "✓ Kopiert" : "Kopieren"}
        </button>
      </div>
      <span className="sr-only" aria-live="polite">{copied ? "In die Zwischenablage kopiert" : ""}</span>
    </div>
  );
}
