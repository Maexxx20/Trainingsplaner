// Kalender-Abo (ICS, RFC 5545) für die Trainings eines Teams. Zeiten in UTC, damit jede
// Kalender-App sie ohne Zeitzonen-Definition richtig anzeigt.

import { FOCUS_LABELS } from "./labels";
import { trainingStart } from "./time";
import type { Focus } from "./types";

export interface CalendarTraining {
  id: string;
  date: string;
  startTime: string;
  iceTimeMinutes: number;
  focus: Focus;
  location: string | null;
}

export interface CalendarInput {
  teamName: string;
  clubName: string | null;
  timezone: string;
  trainings: CalendarTraining[];
  /** Öffentliche Adresse der App, für den Link in der Beschreibung */
  siteUrl: string;
  now?: Date;
}

function utc(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Text-Werte escapen (RFC 5545, 3.3.11) */
export function escapeText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Zeilen über 75 Bytes falten (RFC 5545, 3.1), ohne UTF-8-Zeichen zu zerschneiden */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74; // Folgezeilen beginnen mit einem Leerzeichen
    if (bytes + b > limit) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += b;
  }
  out.push(current);
  return out.join("\r\n ");
}

export function buildIcs(input: CalendarInput): string {
  const now = input.now ?? new Date();
  const title = [input.clubName, input.teamName].filter(Boolean).join(" ");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Eistraining//Trainingsplaner//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(`Eistraining ${title}`)}`,
    `X-WR-TIMEZONE:${input.timezone}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
  ];
  for (const t of input.trainings) {
    const start = trainingStart(t, input.timezone);
    const end = new Date(start.getTime() + t.iceTimeMinutes * 60_000);
    const description = `Fokus: ${FOCUS_LABELS[t.focus]}\nAn- oder abmelden: ${input.siteUrl}/trainings`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:training-${t.id}@eistraining`,
      `DTSTAMP:${utc(now)}`,
      `DTSTART:${utc(start)}`,
      `DTEND:${utc(end)}`,
      `SUMMARY:${escapeText(`Eistraining ${input.teamName}`)}`,
      `DESCRIPTION:${escapeText(description)}`,
      ...(t.location ? [`LOCATION:${escapeText(t.location)}`] : []),
      `URL:${input.siteUrl}/trainings`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "TRIGGER:-PT3H",
      `DESCRIPTION:${escapeText(`Eistraining ${input.teamName}: an- oder abmelden`)}`,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
