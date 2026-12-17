import { describe, expect, it } from "vitest";
import { EXERCISES } from "./exercises";

describe("Übungssammlung", () => {
  it("hat mindestens 60 Übungen", () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(60);
  });

  it("hat eindeutige IDs", () => {
    const ids = EXERCISES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(EXERCISES.map((e) => [e.id, e] as const))("%s hat gültige Werte", (_id, e) => {
    expect(e.name.length).toBeGreaterThan(3);
    const sentences = e.description.split(/[.!?](\s|$)/).filter((s) => s.trim().length > 1);
    expect(sentences.length).toBeGreaterThanOrEqual(2);
    expect(sentences.length).toBeLessThanOrEqual(4);
    expect(e.description).not.toMatch(/ß/);
    expect(e.name).not.toMatch(/ß/);
    expect(e.minPlayers).toBeGreaterThanOrEqual(1);
    expect(e.maxPlayers).toBeGreaterThanOrEqual(e.minPlayers);
    expect(e.durationMin).toBeGreaterThanOrEqual(1);
    expect(e.durationMax).toBeGreaterThanOrEqual(e.durationMin);
    expect([0, 1, 2]).toContain(e.goalies);
    expect([1, 2, 3]).toContain(e.intensity);
  });

  it("deckt jede Kategorie ab", () => {
    for (const c of ["warmup", "main", "game", "cooldown"]) {
      expect(EXERCISES.some((e) => e.category === c)).toBe(true);
    }
  });
});
