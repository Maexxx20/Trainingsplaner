import { createMockDb, type MockDb } from "./mock-seed";

// Demo-Sandboxen für «Live ausprobieren»: Jeder Besucher bekommt ein eigenes Beispielteam im
// Arbeitsspeicher. Nichts davon landet in der Datenbank. Sandboxen verfallen nach Inaktivität
// und spätestens nach MAX_AGE, danach startet die Demo frisch.

export const DEMO_COOKIE = "demo_session";
export const DEMO_COOKIE_OPTIONS = {
  path: "/",
  sameSite: "lax" as const,
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  maxAge: 4 * 60 * 60,
};
export const SANDBOX_IDLE_MS = 60 * 60 * 1000; // 1 h ohne Aktivität
export const SANDBOX_MAX_AGE_MS = 4 * 60 * 60 * 1000; // spätestens nach 4 h zurücksetzen
export const SANDBOX_LIMIT = 200; // pro Server-Instanz, älteste fliegen zuerst raus

interface Sandbox {
  db: MockDb;
  createdAt: number;
  lastUsed: number;
}

const g = globalThis as unknown as { __demoSandboxes?: Map<string, Sandbox> };
function store() {
  if (!g.__demoSandboxes) g.__demoSandboxes = new Map();
  return g.__demoSandboxes;
}

export function isValidSandboxId(id: string | undefined): id is string {
  return !!id && /^[a-z0-9]{16,40}$/.test(id);
}

export function newSandboxId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 24);
}

function prune(now: number) {
  const s = store();
  for (const [id, box] of s) {
    if (now - box.lastUsed > SANDBOX_IDLE_MS || now - box.createdAt > SANDBOX_MAX_AGE_MS) s.delete(id);
  }
  while (s.size > SANDBOX_LIMIT) {
    const oldest = [...s.entries()].sort((a, b) => a[1].lastUsed - b[1].lastUsed)[0];
    s.delete(oldest[0]);
  }
}

/** Liefert den Speicher der Sandbox; legt ihn frisch an, wenn er fehlt oder abgelaufen ist. */
export function sandboxDb(id: string, now = Date.now()): MockDb {
  prune(now);
  const s = store();
  let box = s.get(id);
  if (!box) {
    box = { db: createMockDb(), createdAt: now, lastUsed: now };
    s.set(id, box);
    prune(now);
  }
  box.lastUsed = now;
  return box.db;
}

export function resetSandbox(id: string) {
  store().delete(id);
}

export function sandboxCount() {
  return store().size;
}
