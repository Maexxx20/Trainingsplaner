// Trainingsbeteiligung pro Spieler. Reine Funktionen, unabhängig von der Datenquelle.

import type { Attendance, Player, Training } from "./types";
import { trainingStart } from "./time";

export interface PlayerParticipation {
  player: Player;
  /** Angemeldet ("dabei") */
  yes: number;
  /** Abgemeldet */
  no: number;
  /** Nicht reagiert */
  unanswered: number;
  /** Anteil der Trainings, bei denen der Spieler angemeldet war, 0–100, gerundet */
  percent: number;
}

export interface ParticipationSummary {
  /** Trainings im Zeitraum, die schon begonnen haben */
  trainings: Training[];
  players: PlayerParticipation[];
  /** Durchschnitt über alle Spieler, 0–100 */
  teamPercent: number;
  /** Durchschnittlich angemeldete Feldspieler bzw. Goalies pro Training */
  avgSkaters: number;
  avgGoalies: number;
}

/**
 * Berechnet die Beteiligung über die letzten `weeks` Wochen.
 * Gezählt werden nur Trainings, die schon begonnen haben. Wer nicht reagiert hat, gilt als nicht dabei.
 */
export function participation(
  trainings: Training[],
  players: Player[],
  attendance: Attendance[],
  opts: { now: Date; weeks: number; timeZone?: string },
): ParticipationSummary {
  const from = opts.now.getTime() - opts.weeks * 7 * 86_400_000;
  const past = trainings
    .filter((t) => {
      const start = trainingStart(t, opts.timeZone).getTime();
      return start <= opts.now.getTime() && start >= from;
    })
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  const ids = new Set(past.map((t) => t.id));

  const byKey = new Map<string, Attendance["status"]>();
  for (const a of attendance) if (ids.has(a.trainingId)) byKey.set(`${a.trainingId}|${a.playerId}`, a.status);

  const rows: PlayerParticipation[] = players.map((player) => {
    let yes = 0;
    let no = 0;
    for (const t of past) {
      const s = byKey.get(`${t.id}|${player.id}`);
      if (s === "yes") yes++;
      else if (s === "no") no++;
    }
    const unanswered = past.length - yes - no;
    return { player, yes, no, unanswered, percent: past.length ? Math.round((yes / past.length) * 100) : 0 };
  });

  rows.sort(
    (a, b) =>
      b.percent - a.percent ||
      a.player.lastName.localeCompare(b.player.lastName, "de-CH") ||
      a.player.firstName.localeCompare(b.player.firstName, "de-CH"),
  );

  const role = new Map(players.map((p) => [p.id, p.role]));
  let skaters = 0;
  let goalies = 0;
  for (const [key, status] of byKey) {
    if (status !== "yes") continue;
    const r = role.get(key.split("|")[1]);
    if (r === "skater") skaters++;
    else if (r === "goalie") goalies++;
  }

  const n = past.length;
  return {
    trainings: past,
    players: rows,
    teamPercent: rows.length && n ? Math.round(rows.reduce((s, r) => s + r.yes, 0) / (rows.length * n) * 100) : 0,
    avgSkaters: n ? Math.round((skaters / n) * 10) / 10 : 0,
    avgGoalies: n ? Math.round((goalies / n) * 10) / 10 : 0,
  };
}
