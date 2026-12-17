import { addDays } from "./time";

export const MAX_SERIES_TRAININGS = 52;

/**
 * Termine einer wöchentlichen Serie: ab firstDate alle 7 Tage bis einschliesslich untilDate.
 * Höchstens MAX_SERIES_TRAININGS Termine.
 */
export function weeklyDates(firstDate: string, untilDate: string): string[] {
  const dates: string[] = [];
  for (let d = firstDate; d <= untilDate && dates.length < MAX_SERIES_TRAININGS; d = addDays(d, 7)) {
    dates.push(d);
  }
  return dates;
}

const WEEKDAYS = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

export function weekdayName(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}
