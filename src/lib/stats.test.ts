import { describe, expect, it } from "vitest";
import { participation } from "./stats";
import type { Attendance, Player, Training } from "./types";

const p = (id: string, role: Player["role"] = "skater", lastName = id): Player => ({
  id, teamId: "t", firstName: "Vor", lastName, role, jerseyNumber: null,
});
const t = (id: string, date: string, startTime = "20:00"): Training => ({
  id, teamId: "t", date, startTime, iceTimeMinutes: 60, focus: "mixed", location: null, notes: null, seriesId: null,
});
const a = (trainingId: string, playerId: string, status: Attendance["status"]): Attendance => ({
  trainingId, playerId, status, updatedAt: "2026-01-01T00:00:00Z",
});

const now = new Date("2026-03-15T12:00:00+01:00");
const trainings = [
  t("alt", "2026-01-01"), // ausserhalb von 4 Wochen
  t("a", "2026-03-03"),
  t("b", "2026-03-10"),
  t("c", "2026-03-12"),
  t("heute-spaeter", "2026-03-15", "20:00"), // noch nicht begonnen
  t("zukunft", "2026-03-20"),
];
const players = [p("anna", "skater", "Ammann"), p("beat", "skater", "Brunner"), p("gian", "goalie", "Graf")];
const attendance = [
  a("a", "anna", "yes"), a("b", "anna", "yes"), a("c", "anna", "yes"),
  a("a", "beat", "yes"), a("b", "beat", "no"),
  a("a", "gian", "yes"), a("c", "gian", "yes"),
  a("alt", "beat", "yes"), a("zukunft", "beat", "yes"), a("heute-spaeter", "beat", "yes"),
];

describe("participation", () => {
  const s = participation(trainings, players, attendance, { now, weeks: 4, timeZone: "Europe/Zurich" });

  it("zählt nur vergangene Trainings im Zeitraum", () => {
    expect(s.trainings.map((x) => x.id)).toEqual(["a", "b", "c"]);
  });

  it("berechnet Prozent, Abmeldungen und fehlende Antworten", () => {
    const beat = s.players.find((r) => r.player.id === "beat")!;
    expect(beat).toMatchObject({ yes: 1, no: 1, unanswered: 1, percent: 33 });
    expect(s.players.find((r) => r.player.id === "anna")!.percent).toBe(100);
    expect(s.players.find((r) => r.player.id === "gian")!.percent).toBe(67);
  });

  it("sortiert absteigend nach Beteiligung", () => {
    expect(s.players.map((r) => r.player.id)).toEqual(["anna", "gian", "beat"]);
  });

  it("berechnet Team-Durchschnitt und Schnitt pro Training", () => {
    expect(s.teamPercent).toBe(67); // 6 von 9
    expect(s.avgSkaters).toBe(1.3); // 4 / 3
    expect(s.avgGoalies).toBe(0.7); // 2 / 3
  });

  it("liefert 0 ohne Trainings", () => {
    const empty = participation([], players, [], { now, weeks: 4 });
    expect(empty.teamPercent).toBe(0);
    expect(empty.players.every((r) => r.percent === 0)).toBe(true);
  });

  it("ein längerer Zeitraum nimmt ältere Trainings mit", () => {
    expect(participation(trainings, players, attendance, { now, weeks: 12 }).trainings).toHaveLength(4);
  });
});
