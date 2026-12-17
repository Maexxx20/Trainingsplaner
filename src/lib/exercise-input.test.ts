import { describe, expect, it } from "vitest";
import { parseExerciseForm } from "./exercise-input";

function form(over: Record<string, string | string[]> = {}) {
  const base: Record<string, string | string[]> = {
    name: "  Drei   gegen zwei ",
    description: "Drei Angreifer gegen zwei Verteidiger, Abschluss aufs Tor.",
    category: "main",
    area: "half",
    focus: ["shooting", "buildup", "shooting", "mixed", "quatsch"],
    minPlayers: "5",
    maxPlayers: "20",
    goalies: "1",
    durationMin: "8",
    durationMax: "15",
    intensity: "3",
    ...over,
  };
  const f = new FormData();
  for (const [k, v] of Object.entries(base)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
}

describe("parseExerciseForm", () => {
  it("liest eine gültige Übung und bereinigt Name und Fokus", () => {
    const r = parseExerciseForm(form());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.input.name).toBe("Drei gegen zwei");
    expect(r.input.focus).toEqual(["shooting", "buildup"]);
    expect(r.input).toMatchObject({ minPlayers: 5, maxPlayers: 20, goalies: 1, durationMin: 8, durationMax: 15, intensity: 3 });
  });

  it("erlaubt eine Übung ohne Fokus-Tag", () => {
    const r = parseExerciseForm(form({ focus: [] }));
    expect(r.ok && r.input.focus).toEqual([]);
  });

  it("meldet verständliche Fehler", () => {
    const r = parseExerciseForm(
      form({ name: "x", description: "kurz", category: "egal", minPlayers: "12", maxPlayers: "4", goalies: "3", durationMin: "20", durationMax: "10", intensity: "" }),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.join(" ")).toMatch(/Name/);
    expect(r.errors.join(" ")).toMatch(/Beschreibung/);
    expect(r.errors.join(" ")).toMatch(/Kategorie/);
    expect(r.errors.join(" ")).toMatch(/Mindestzahl/);
    expect(r.errors.join(" ")).toMatch(/Goalies/);
    expect(r.errors.join(" ")).toMatch(/kürzeste Dauer/);
    expect(r.errors.join(" ")).toMatch(/Intensität/);
  });

  it("lehnt Kommazahlen ab", () => {
    expect(parseExerciseForm(form({ durationMin: "7.5" })).ok).toBe(false);
  });
});
