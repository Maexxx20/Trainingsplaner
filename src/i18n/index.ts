import { DEFAULT_LOCALE, type Locale } from "./config";
import { de, type Messages } from "./messages/de";
import { fr } from "./messages/fr";
import type { DeepPartial } from "./types";

const DICTIONARIES: Record<Locale, DeepPartial<Messages>> = { de, fr };

function merge<T>(base: T, over: DeepPartial<T> | undefined): T {
  if (!over) return base;
  const out = { ...base } as Record<string, unknown>;
  for (const [k, v] of Object.entries(over)) {
    const b = (base as Record<string, unknown>)[k];
    if (v && typeof v === "object" && b && typeof b === "object") out[k] = merge(b, v as DeepPartial<typeof b>);
    else if (typeof v === "string" && v !== "") out[k] = v;
  }
  return out as T;
}

/** Texte einer Sprache; fehlende Schlüssel kommen aus dem Deutschen. */
export function getMessages(locale: Locale = DEFAULT_LOCALE): Messages {
  return locale === "de" ? de : merge(de, DICTIONARIES[locale]);
}

/** Platzhalter {name} ersetzen */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => (key in values ? String(values[key]) : m));
}

/** Alle Schlüssel als Pfade, z. B. "nav.team" (für Vollständigkeitsprüfungen) */
export function keyPaths(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keyPaths(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

/** Anteil übersetzter Schlüssel (0–1) */
export function coverage(locale: Locale): number {
  const all = keyPaths(de).filter((k) => !k.endsWith("footer.partial"));
  const have = new Set(keyPaths(DICTIONARIES[locale]));
  return all.filter((k) => have.has(k)).length / all.length;
}

export { de, type Messages };
