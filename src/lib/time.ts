// Zeit-Hilfen ohne externe Bibliotheken. Trainings werden als lokales Datum + Startzeit
// in der Zeitzone des Teams gespeichert (Standard Europe/Zurich).

export const DEFAULT_TIMEZONE = "Europe/Zurich";
export const REGISTRATION_DEADLINE_HOURS = 2;

function tzOffsetMs(timeZone: string, utcMs: number): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = Object.fromEntries(dtf.formatToParts(new Date(utcMs)).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** Lokales Datum (YYYY-MM-DD) + Zeit (HH:MM) in einer Zeitzone -> Date (UTC-Zeitpunkt) */
export function zonedDateTime(date: string, time: string, timeZone = DEFAULT_TIMEZONE): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let result = guess - tzOffsetMs(timeZone, guess);
  // Zweiter Durchgang fuer Sommerzeit-Wechsel
  result = guess - tzOffsetMs(timeZone, result);
  return new Date(result);
}

/** Datum und Uhrzeit eines Zeitpunkts in einer Zeitzone */
export function toZoned(at: Date, timeZone = DEFAULT_TIMEZONE): { date: string; time: string } {
  const dtf = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const p = Object.fromEntries(dtf.formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

export function trainingStart(training: { date: string; startTime: string }, timeZone = DEFAULT_TIMEZONE): Date {
  return zonedDateTime(training.date, training.startTime, timeZone);
}

export function registrationDeadline(
  training: { date: string; startTime: string },
  timeZone = DEFAULT_TIMEZONE,
): Date {
  return new Date(trainingStart(training, timeZone).getTime() - REGISTRATION_DEADLINE_HOURS * 3600_000);
}

export function isRegistrationOpen(
  training: { date: string; startTime: string },
  now: Date = new Date(),
  timeZone = DEFAULT_TIMEZONE,
): boolean {
  return now.getTime() < registrationDeadline(training, timeZone).getTime();
}

/** z. B. "Do, 18. Dez." */
export function formatDateShort(date: string, timeZone = DEFAULT_TIMEZONE): string {
  return new Intl.DateTimeFormat("de-CH", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(zonedDateTime(date, "12:00", timeZone));
}

/** z. B. "Donnerstag, 18. Dezember 2026" */
export function formatDateLong(date: string, timeZone = DEFAULT_TIMEZONE): string {
  return new Intl.DateTimeFormat("de-CH", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(zonedDateTime(date, "12:00", timeZone));
}

/** Menschlich lesbare Restzeit, z. B. "in 3 Std. 20 Min." oder "in 2 Tagen" */
export function formatRelative(target: Date, now: Date = new Date()): string {
  const diffMin = Math.round((target.getTime() - now.getTime()) / 60_000);
  const abs = Math.abs(diffMin);
  let text: string;
  if (abs < 60) text = `${abs} Min.`;
  else if (abs < 24 * 60) {
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    text = m ? `${h} Std. ${m} Min.` : `${h} Std.`;
  } else {
    const d = Math.round(abs / (24 * 60));
    text = d === 1 ? "1 Tag" : `${d} Tagen`;
  }
  return diffMin >= 0 ? `in ${text}` : `vor ${text}`;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}
