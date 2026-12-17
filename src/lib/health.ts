import "server-only";
import { createClient } from "@supabase/supabase-js";
import { checkEnv, type EnvCheck } from "./env";

export type CheckStatus = "ok" | "warning" | "error";

export interface HealthReport {
  ok: boolean;
  dataSource: string;
  env: EnvCheck[];
  database: { status: CheckStatus; message: string };
  ai: { status: CheckStatus; message: string };
  checkedAt: string;
}

const EXPECTED_SCHEMA = "20261220";

/** Prüft Konfiguration und Datenbank. Wirft nie, sondern meldet Probleme als Text. */
export async function runHealthCheck(env: Record<string, string | undefined> = process.env): Promise<HealthReport> {
  const envChecks = checkEnv(env);
  const dataSource = env.DATA_SOURCE?.trim() || "mock";
  const database = await checkDatabase(env, dataSource);
  const ai = env.ANTHROPIC_API_KEY?.trim()
    ? { status: "ok" as const, message: "Schlüssel gesetzt. Der KI-Vorschlag ist eingeschaltet (wird hier nicht aufgerufen, um keine Kosten zu verursachen)." }
    : { status: "warning" as const, message: "Kein Schlüssel. Der KI-Vorschlag ist ausgeblendet, der regelbasierte Generator funktioniert." };
  const envOk = envChecks.every((c) => c.status === "ok" || c.status === "optional");
  return {
    ok: envOk && database.status !== "error",
    dataSource,
    env: envChecks,
    database,
    ai,
    checkedAt: new Date().toISOString(),
  };
}

async function checkDatabase(env: Record<string, string | undefined>, dataSource: string) {
  if (dataSource !== "supabase") {
    return { status: "warning" as const, message: "Demo-Modus (DATA_SOURCE ist nicht \"supabase\"). Es wird keine Datenbank verwendet, Änderungen gehen beim Neustart verloren." };
  }
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) {
    return { status: "error" as const, message: "Datenbank nicht prüfbar: Supabase-URL oder Schlüssel fehlt." };
  }
  try {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const result = await Promise.race([
      client.rpc("app_health"),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 8000)),
    ]);
    if (result.error) {
      const msg = result.error.message ?? "";
      if (/app_health|does not exist|schema cache|PGRST202/i.test(msg + (result.error.code ?? ""))) {
        return { status: "error" as const, message: "Datenbank erreichbar, aber die Migrationen fehlen. Bitte Schritt «Datenbank einrichten» in DEPLOY.md ausführen." };
      }
      if (/fetch failed|network|ECONNREFUSED|ENOTFOUND/i.test(msg)) {
        return { status: "error" as const, message: "Datenbank nicht erreichbar (keine Verbindung). Stimmt NEXT_PUBLIC_SUPABASE_URL, und ist das Supabase-Projekt aktiv (nicht pausiert)?" };
      }
      if (/invalid api key|jwt|apikey|401/i.test(msg)) {
        return { status: "error" as const, message: "Supabase lehnt den Schlüssel ab. Bitte NEXT_PUBLIC_SUPABASE_ANON_KEY prüfen." };
      }
      return { status: "error" as const, message: `Datenbank meldet einen Fehler: ${msg.slice(0, 200)}` };
    }
    const data = (result.data ?? {}) as { schema?: string; global_exercises?: number };
    if ((data.schema ?? "") < EXPECTED_SCHEMA) {
      return { status: "error" as const, message: "Datenbank erreichbar, aber nicht auf dem neusten Stand. Bitte alle Migrationen einspielen." };
    }
    if (!data.global_exercises) {
      return { status: "warning" as const, message: "Datenbank erreichbar, aber die Übungsbibliothek ist leer. Bitte supabase/seed.sql einspielen (DEPLOY.md)." };
    }
    return { status: "ok" as const, message: `Datenbank erreichbar, Migrationen aktuell, ${data.global_exercises} Übungen in der Bibliothek.` };
  } catch (e) {
    const reason = e instanceof Error && e.message === "timeout" ? "Zeitüberschreitung nach 8 Sekunden" : "keine Verbindung";
    return { status: "error" as const, message: `Datenbank nicht erreichbar (${reason}). Stimmt NEXT_PUBLIC_SUPABASE_URL, und ist das Supabase-Projekt aktiv (nicht pausiert)?` };
  }
}
