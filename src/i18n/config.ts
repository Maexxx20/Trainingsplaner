// Mehrsprachigkeit (Extra 2): Deutsch ist vollständig, Französisch ist als Struktur vorbereitet.
// Neue Sprache: Datei in messages/ anlegen, hier eintragen, fertig.

export const LOCALES = ["de", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "de";
export const LOCALE_COOKIE = "sprache";

/** BCP-47-Tag für das lang-Attribut */
export const LOCALE_TAGS: Record<Locale, string> = { de: "de-CH", fr: "fr-CH" };
export const LOCALE_NAMES: Record<Locale, string> = { de: "Deutsch", fr: "Français" };
/** "fertig" oder "struktur" (nur teilweise übersetzt, Rest fällt auf Deutsch zurück) */
export const LOCALE_STATUS: Record<Locale, "fertig" | "struktur"> = { de: "fertig", fr: "struktur" };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}
