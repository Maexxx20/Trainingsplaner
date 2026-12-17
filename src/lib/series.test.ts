import { describe, expect, it } from "vitest";
import { MAX_SERIES_TRAININGS, weekdayName, weeklyDates } from "./series";
import { normalizeCode, randomCode, CODE_ALPHABET } from "./codes";

describe("weeklyDates", () => {
  it("liefert jeden Dienstag bis zum Enddatum", () => {
    expect(weeklyDates("2027-01-05", "2027-01-26")).toEqual(["2027-01-05", "2027-01-12", "2027-01-19", "2027-01-26"]);
    expect(weekdayName("2027-01-05")).toBe("Dienstag");
  });
  it("überschreitet Monats- und Jahresgrenzen und die Zeitumstellung", () => {
    expect(weeklyDates("2026-12-29", "2027-01-12")).toEqual(["2026-12-29", "2027-01-05", "2027-01-12"]);
    expect(weeklyDates("2027-03-23", "2027-04-06")).toEqual(["2027-03-23", "2027-03-30", "2027-04-06"]);
  });
  it("ist leer, wenn das Enddatum vor dem Start liegt", () => {
    expect(weeklyDates("2027-01-05", "2027-01-01")).toEqual([]);
  });
  it("begrenzt sehr lange Serien", () => {
    expect(weeklyDates("2027-01-05", "2035-01-01")).toHaveLength(MAX_SERIES_TRAININGS);
  });
});

describe("Codes", () => {
  it("erzeugt Codes aus dem lesbaren Alphabet", () => {
    const c = randomCode(6);
    expect(c).toHaveLength(6);
    for (const ch of c) expect(CODE_ALPHABET).toContain(ch);
  });
  it("normalisiert Eingaben", () => {
    expect(normalizeCode(" ehc-4dm ")).toBe("EHC4DM");
  });
});
