// Einfaches Rate-Limit im Arbeitsspeicher (gleitendes Fenster), pro Server-Instanz.
// Schützt die KI-Route vor Kosten und den Beitritt per Teamcode vor Durchprobieren.
// Zusätzlich begrenzt die Datenbank Beitritte pro Konto (Migration 20261223000000).
// Für mehrere Instanzen mit gemeinsamem Zähler: siehe NEXT_STEPS.md (Redis/KV).

export interface RateLimitRule {
  /** Anzahl erlaubter Aufrufe … */
  max: number;
  /** … pro Zeitfenster in Millisekunden */
  windowMs: number;
}

export const RATE_LIMITS = {
  /** KI-Vorschlag pro Konto */
  aiSuggestion: { max: 10, windowMs: 10 * 60_000 },
  /** Teamcode prüfen oder beitreten pro IP-Adresse */
  teamCode: { max: 20, windowMs: 10 * 60_000 },
  /** Login-Mails pro IP-Adresse */
  magicLink: { max: 5, windowMs: 10 * 60_000 },
} satisfies Record<string, RateLimitRule>;

const g = globalThis as unknown as { __rateLimits?: Map<string, number[]> };
function buckets() {
  if (!g.__rateLimits) g.__rateLimits = new Map();
  return g.__rateLimits;
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  /** Sekunden bis wieder ein Aufruf erlaubt ist */
  retryAfter: number;
}

/** Zählt einen Aufruf und sagt, ob er erlaubt ist. */
export function hit(bucket: string, subject: string, rule: RateLimitRule, now = Date.now()): RateLimitResult {
  const key = `${bucket}:${subject}`;
  const map = buckets();
  const since = now - rule.windowMs;
  const hits = (map.get(key) ?? []).filter((t) => t > since);
  if (hits.length >= rule.max) {
    map.set(key, hits);
    return { ok: false, remaining: 0, retryAfter: Math.ceil((hits[0] + rule.windowMs - now) / 1000) };
  }
  hits.push(now);
  map.set(key, hits);
  if (map.size > 10_000) {
    for (const [k, v] of map) if (!v.some((t) => t > since)) map.delete(k);
  }
  return { ok: true, remaining: rule.max - hits.length, retryAfter: 0 };
}

export function rateLimitMessage(r: RateLimitResult): string {
  const minutes = Math.max(1, Math.ceil(r.retryAfter / 60));
  return `Zu viele Versuche. Bitte in ${minutes} ${minutes === 1 ? "Minute" : "Minuten"} nochmals.`;
}

/** Nur für Tests */
export function resetRateLimits() {
  buckets().clear();
}
