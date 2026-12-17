import { describe, expect, it } from "vitest";
import { summarizeAttendance } from "./attendance";
import { isRegistrationOpen, registrationDeadline, zonedDateTime, toZoned } from "./time";
import type { Player, Training } from "./types";

const t: Training = {
  id: "t",
  teamId: "x",
  date: "2026-12-18",
  startTime: "20:00",
  iceTimeMinutes: 60,
  focus: "mixed",
  location: null,
  notes: null,
  seriesId: null,
};
const p = (id: string, role: "skater" | "goalie", lastName = id): Player => ({
  id,
  teamId: "x",
  firstName: "A",
  lastName,
  role,
  jerseyNumber: null,
});

describe("summarizeAttendance", () => {
  it("zählt Feldspieler und Goalies getrennt und findet Unbeantwortete", () => {
    const players = [p("a", "skater"), p("b", "skater"), p("g", "goalie"), p("c", "skater")];
    const s = summarizeAttendance(t, players, [
      { trainingId: "t", playerId: "a", status: "yes", updatedAt: "" },
      { trainingId: "t", playerId: "b", status: "no", updatedAt: "" },
      { trainingId: "t", playerId: "g", status: "yes", updatedAt: "" },
      { trainingId: "anderes", playerId: "c", status: "yes", updatedAt: "" },
    ]);
    expect(s.skatersYes.map((x) => x.id)).toEqual(["a"]);
    expect(s.goaliesYes.map((x) => x.id)).toEqual(["g"]);
    expect(s.declined.map((x) => x.id)).toEqual(["b"]);
    expect(s.pending.map((x) => x.id)).toEqual(["c"]);
  });
});

describe("Anmeldeschluss", () => {
  it("rechnet Zürcher Lokalzeit korrekt in UTC um (Winterzeit)", () => {
    expect(zonedDateTime("2026-12-18", "20:00").toISOString()).toBe("2026-12-18T19:00:00.000Z");
  });

  it("rechnet Zürcher Lokalzeit korrekt in UTC um (Sommerzeit)", () => {
    expect(zonedDateTime("2026-07-01", "20:00").toISOString()).toBe("2026-07-01T18:00:00.000Z");
  });

  it("liegt 2 Stunden vor Trainingsbeginn", () => {
    expect(registrationDeadline(t).toISOString()).toBe("2026-12-18T17:00:00.000Z");
  });

  it("ist bis kurz vor dem Schluss offen und danach gesperrt", () => {
    expect(isRegistrationOpen(t, new Date("2026-12-18T16:59:00Z"))).toBe(true);
    expect(isRegistrationOpen(t, new Date("2026-12-18T17:00:00Z"))).toBe(false);
    expect(isRegistrationOpen(t, new Date("2026-12-18T19:30:00Z"))).toBe(false);
  });

  it("wandelt Zeitpunkte zurück in Lokalzeit", () => {
    expect(toZoned(new Date("2026-12-18T19:00:00Z"))).toEqual({ date: "2026-12-18", time: "20:00" });
  });
});
