"use client";

import { useState } from "react";

export function CopyField({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex gap-2">
        <input readOnly value={value} className={`input min-w-0 ${mono ? "font-mono tracking-widest" : "text-sm"}`} onFocus={(e) => e.target.select()} />
        <button
          type="button"
          className="btn-secondary shrink-0"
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
    </div>
  );
}
