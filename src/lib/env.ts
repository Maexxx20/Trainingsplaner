// Zentrale Liste aller Umgebungsvariablen mit Erklärung. Wird von der Prüfseite (/status),
// der Health-Route und DEPLOY.md verwendet. Werte werden nie ausgegeben, nur ob sie gesetzt sind.

export type EnvStatus = "ok" | "missing" | "invalid" | "optional";

export interface EnvVarInfo {
  name: string;
  /** Wofür die Variable gebraucht wird */
  purpose: string;
  /** Wo man den Wert findet */
  where: string;
  /** Pflicht, wenn diese Bedingung zutrifft */
  required: (env: EnvLike) => boolean;
  /** Prüft die Form des Werts (ohne ihn zu verraten) */
  validate?: (value: string) => string | null;
  /** Darf im Browser landen (NEXT_PUBLIC_*)? */
  public: boolean;
}

export type EnvLike = Record<string, string | undefined>;

const isSupabase = (env: EnvLike) => env.DATA_SOURCE === "supabase";

export const ENV_VARS: EnvVarInfo[] = [
  {
    name: "DATA_SOURCE",
    purpose: "Datenquelle: \"supabase\" für den echten Betrieb, \"mock\" für eine reine Demo ohne Datenbank.",
    where: "Selbst setzen. Für echte Nutzer: supabase",
    required: () => false,
    validate: (v) => (v === "supabase" || v === "mock" ? null : 'Erlaubt sind "supabase" oder "mock".'),
    public: false,
  },
  {
    name: "NEXT_PUBLIC_SUPABASE_URL",
    purpose: "Adresse des Supabase-Projekts.",
    where: "Supabase → Project Settings → Data API → Project URL",
    required: isSupabase,
    validate: (v) => (/^https?:\/\/[^\s/]+/.test(v) ? null : "Muss mit https:// beginnen, z. B. https://abcd.supabase.co"),
    public: true,
  },
  {
    name: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    purpose: "Öffentlicher Schlüssel für Supabase (darf im Browser stehen, Rechte regelt die Datenbank).",
    where: "Supabase → Project Settings → API Keys → anon / publishable key",
    required: isSupabase,
    validate: (v) => (v.length >= 20 ? null : "Sieht zu kurz aus. Bitte den ganzen Schlüssel kopieren."),
    public: true,
  },
  {
    name: "NEXT_PUBLIC_SITE_URL",
    purpose: "Öffentliche Adresse der App, für Links in E-Mails, Kalender-Abos und geteilte Pläne.",
    where: "Deine Vercel-Domain, z. B. https://eistraining.vercel.app (ohne / am Schluss)",
    required: isSupabase,
    validate: (v) => (/^https?:\/\/[^\s]+[^/]$/.test(v) ? null : "Vollständige Adresse ohne / am Schluss, z. B. https://eistraining.ch"),
    public: true,
  },
  {
    name: "DEFAULT_PLAN",
    purpose: "Optional: Stufe für Teams ohne Abo. \"pro\" schaltet während der Testphase alle Funktionen für alle frei. Standard: free.",
    where: "Selbst setzen: free oder pro",
    required: () => false,
    validate: (v) => (v === "free" || v === "pro" ? null : 'Erlaubt sind "free" oder "pro".'),
    public: false,
  },
  {
    name: "ANTHROPIC_API_KEY",
    purpose: "Optional: KI-Vorschlag für Trainingspläne (Pro). Ohne Key ist die Funktion ausgeblendet.",
    where: "Claude Console → Settings → API Keys (console.anthropic.com)",
    required: () => false,
    validate: (v) => (v.length >= 20 ? null : "Sieht zu kurz aus."),
    public: false,
  },
  {
    name: "ANTHROPIC_MODEL",
    purpose: "Optional: anderes Claude-Modell für den KI-Vorschlag. Standard: claude-opus-5-5.",
    where: "Nur setzen, wenn du bewusst ein anderes Modell willst.",
    required: () => false,
    public: false,
  },
  {
    name: "CRON_SECRET",
    purpose: "Optional: schützt den täglichen Erinnerungs-Job (/api/cron/erinnerungen). Ohne ist der Job aus.",
    where: "Selbst erfinden: lange Zufallszeichenkette, z. B. mit «openssl rand -hex 32». Vercel schickt sie beim Cron automatisch mit.",
    required: () => false,
    validate: (v) => (v.length >= 16 ? null : "Mindestens 16 Zeichen."),
    public: false,
  },
  {
    name: "SUPABASE_SERVICE_ROLE_KEY",
    purpose: "Optional: nur für den Erinnerungs-Job, der teamübergreifend liest. Geheim, nur auf dem Server.",
    where: "Supabase → Project Settings → API Keys → service_role (bzw. Secret key)",
    required: () => false,
    validate: (v) => (v.length >= 20 ? null : "Sieht zu kurz aus."),
    public: false,
  },
  {
    name: "EMAIL_PROVIDER",
    purpose: "Optional: Versanddienst für E-Mails. Heute nur «console» (nichts wird verschickt, Standard).",
    where: "Später, wenn ein Versanddienst eingebaut ist (siehe NEXT_STEPS.md). Bis dahin leer lassen.",
    required: () => false,
    public: false,
  },
];

export interface EnvCheck {
  name: string;
  status: EnvStatus;
  message: string;
  purpose: string;
  where: string;
}

export function checkEnv(env: EnvLike): EnvCheck[] {
  return ENV_VARS.map((v) => {
    const value = env[v.name]?.trim();
    const base = { name: v.name, purpose: v.purpose, where: v.where };
    if (!value) {
      return v.required(env)
        ? { ...base, status: "missing" as const, message: "Fehlt. Bitte setzen (siehe «Wo finden»)." }
        : { ...base, status: "optional" as const, message: "Nicht gesetzt (optional)." };
    }
    const problem = v.validate?.(value) ?? null;
    return problem ? { ...base, status: "invalid" as const, message: problem } : { ...base, status: "ok" as const, message: "Gesetzt." };
  });
}

/** Öffentliche Adresse der App: NEXT_PUBLIC_SITE_URL, sonst aus der Anfrage abgeleitet. */
export function siteUrl(fallbackOrigin: string): string {
  const v = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  return v || fallbackOrigin;
}
