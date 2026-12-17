// Serverseitige Eingabeprüfung für Server Actions. Server Actions sind öffentliche Endpunkte:
// Werte können beliebig manipuliert ankommen, darum hier Typ, Länge und Bereich prüfen.

export const MAX = {
  teamName: 60,
  clubName: 80,
  personName: 60,
  code: 24,
  location: 100,
  notes: 500,
  generator: 30,
  planItems: 40,
} as const;

/** Text kürzen-frei prüfen: zu lang = Fehler, statt still abzuschneiden. */
export function text(value: unknown, max: number, label: string, opts: { required?: boolean } = {}): string {
  if (value !== null && value !== undefined && typeof value !== "string") throw new Error(`${label}: ungültiger Wert.`);
  const v = (value ?? "").toString().trim();
  if (opts.required && !v) throw new Error(`Bitte ${label} angeben.`);
  if (v.length > max) throw new Error(`${label} ist zu lang (höchstens ${max} Zeichen).`);
  // Steuerzeichen (ausser Zeilenumbruch und Tab) entfernen
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

export function int(value: unknown, min: number, max: number, label: string): number {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${label} muss eine ganze Zahl zwischen ${min} und ${max} sein.`);
  }
  return n;
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) throw new Error(`${label}: ungültiger Wert.`);
  return value as T;
}

export function id(value: unknown, label = "ID"): string {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(value)) throw new Error(`${label}: ungültig.`);
  return value;
}
