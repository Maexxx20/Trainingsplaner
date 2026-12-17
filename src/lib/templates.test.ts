import { describe, expect, it } from "vitest";
import { EXERCISES } from "../../data/exercises";
import { generatePlan } from "./generator";
import { applyTemplate } from "./templates";
import type { PlanTemplate } from "./types";

function template(ice = 60): PlanTemplate {
  const r = generatePlan({ fieldPlayers: 14, goalies: 2, iceTimeMinutes: ice, focus: "passing", exercises: EXERCISES, seed: 11 });
  if (!r.ok) throw new Error(r.error);
  return {
    id: "tpl",
    teamId: "t",
    name: "Passen Standard",
    focus: "passing",
    iceTimeMinutes: ice,
    createdAt: "2026-01-01T00:00:00Z",
    items: r.plan.items.map((i) => ({ exerciseId: i.exercise.id, durationMinutes: i.durationMinutes })),
  };
}

describe("applyTemplate", () => {
  it("übernimmt eine Vorlage mit gleicher Eiszeit unverändert", () => {
    const tpl = template();
    const r = applyTemplate(tpl, EXERCISES, 60);
    expect(r.adjusted).toBe(false);
    expect(r.items.map((i) => i.durationMinutes)).toEqual(tpl.items.map((i) => i.durationMinutes));
    expect(r.items[1].startMinute).toBe(tpl.items[0].durationMinutes);
  });

  it("passt die Minuten an eine andere Eiszeit an", () => {
    const r = applyTemplate(template(), EXERCISES, 70);
    expect(r.adjusted).toBe(true);
    expect(r.items.reduce((s, i) => s + i.durationMinutes, 0)).toBe(70);
    for (const i of r.items) {
      expect(i.durationMinutes).toBeGreaterThanOrEqual(i.exercise.durationMin);
      expect(i.durationMinutes).toBeLessThanOrEqual(i.exercise.durationMax);
    }
  });

  it("meldet, wenn die Eiszeit nicht erreichbar ist", () => {
    const r = applyTemplate(template(), EXERCISES, 15);
    expect(r.unfitted).toBe(true);
    expect(r.items.length).toBeGreaterThan(0);
  });

  it("überspringt gelöschte Übungen", () => {
    const tpl = template();
    tpl.items[1].exerciseId = "gibt-es-nicht";
    const r = applyTemplate(tpl, EXERCISES, 60);
    expect(r.missing).toBe(1);
    expect(r.items).toHaveLength(tpl.items.length - 1);
  });
});
