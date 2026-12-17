import { describe, expect, it } from "vitest";
import { buildIcs, escapeText, foldLine } from "./ics";

const base = {
  teamName: "Senioren 1",
  clubName: "EHC Test",
  timezone: "Europe/Zurich",
  siteUrl: "https://eistraining.example",
  now: new Date("2026-12-01T10:00:00Z"),
};

describe("buildIcs", () => {
  it("erzeugt gültige Termine in UTC (Winter- und Sommerzeit)", () => {
    const ics = buildIcs({
      ...base,
      trainings: [
        { id: "t1", date: "2027-01-12", startTime: "19:45", iceTimeMinutes: 60, focus: "passing", location: "Eishalle; Nord" },
        { id: "t2", date: "2027-07-06", startTime: "19:45", iceTimeMinutes: 75, focus: "mixed", location: null },
      ],
    });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20270112T184500Z");
    expect(ics).toContain("DTEND:20270112T194500Z");
    expect(ics).toContain("DTSTART:20270706T174500Z");
    expect(ics).toContain("DTEND:20270706T190000Z");
    expect(ics).toContain("UID:training-t1@eistraining");
    expect(ics).toContain("LOCATION:Eishalle\\; Nord");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });

  it("leerer Kalender ist trotzdem gültig", () => {
    const ics = buildIcs({ ...base, trainings: [] });
    expect(ics).toContain("X-WR-CALNAME:Eistraining EHC Test Senioren 1");
    expect(ics).not.toContain("VEVENT");
  });
});

describe("Hilfsfunktionen", () => {
  it("escaped Sonderzeichen", () => {
    expect(escapeText("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });
  it("faltet lange Zeilen ohne Umlaute zu zerschneiden", () => {
    const folded = foldLine("DESCRIPTION:" + "ä".repeat(60));
    const parts = folded.split("\r\n ");
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.join("")).toBe("DESCRIPTION:" + "ä".repeat(60));
    expect(parts.every((p) => new TextEncoder().encode(p).length <= 75)).toBe(true);
  });
});
