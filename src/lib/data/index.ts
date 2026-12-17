import "server-only";
import { cookies } from "next/headers";
import type { Repository } from "./repository";
import { MockRepository } from "./mock-repository";
import { SupabaseRepository } from "./supabase-repository";
import { DEMO_COOKIE, isValidSandboxId, sandboxDb } from "./demo-sandbox";

export type DataSource = "mock" | "supabase";

/** Konfigurierte Datenquelle (DATA_SOURCE). Eine Demo-Sandbox ändert daran nichts. */
export function dataSource(): DataSource {
  return process.env.DATA_SOURCE === "supabase" ? "supabase" : "mock";
}

let instance: Repository | null = null;

function baseRepository(): Repository {
  if (!instance) {
    instance = dataSource() === "supabase" ? new SupabaseRepository() : new MockRepository();
  }
  return instance;
}

/** ID der Demo-Sandbox dieser Anfrage oder null */
export async function currentSandboxId(): Promise<string | null> {
  const id = (await cookies()).get(DEMO_COOKIE)?.value;
  return isValidSandboxId(id) ? id : null;
}

/**
 * Liefert die Datenschicht für diese Anfrage: In der Demo-Sandbox («Live ausprobieren») ein
 * eigenes Beispielteam im Speicher, sonst je nach DATA_SOURCE Supabase oder den Mock.
 */
export async function getRepository(): Promise<Repository> {
  const sandbox = await currentSandboxId();
  if (sandbox) return new MockRepository(() => sandboxDb(sandbox), sandbox);
  return baseRepository();
}

/** Läuft diese Anfrage in einer Demo-Sandbox? (Dann z. B. kein kostenpflichtiger KI-Aufruf) */
export function isSandbox(repo: Repository): boolean {
  return repo instanceof MockRepository && repo.sandboxId !== null;
}

export type { Repository } from "./repository";
