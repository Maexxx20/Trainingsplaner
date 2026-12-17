// Angaben für Impressum und Datenschutzerklärung. ALLE Werte in [ECKIGEN KLAMMERN] sind Platzhalter
// und müssen vor der Veröffentlichung ersetzt werden. Die Seiten markieren Platzhalter gelb.

export const LEGAL = {
  /** Wer die App betreibt (Person oder Firma) */
  operatorName: "[VORNAME NACHNAME oder FIRMA]",
  /** Rechtsform, falls Firma, z. B. «Einzelunternehmen» oder «GmbH» */
  legalForm: "[RECHTSFORM, z. B. Einzelunternehmen]",
  street: "[STRASSE NR.]",
  zipCity: "[PLZ ORT]",
  country: "Schweiz",
  email: "[KONTAKT-E-MAIL]",
  /** UID (CHE-…), falls im Handelsregister eingetragen, sonst leer lassen */
  uid: "[UID, z. B. CHE-123.456.789, falls vorhanden]",
  /** Wo die Datenbank läuft (Supabase-Region aus Schritt 1 in DEPLOY.md) */
  databaseRegion: "[REGION, z. B. Zürich (Schweiz) oder Frankfurt (EU)]",
  /** Anbieter für die Login-Mails (SMTP), siehe DEPLOY.md Schritt 4 */
  emailProvider: "[E-MAIL-VERSANDDIENST, z. B. Resend, Brevo]",
  /** Stand der Texte */
  lastUpdated: "[DATUM]",
} as const;

export const isPlaceholder = (v: string) => /^\[.*\]$/.test(v);
