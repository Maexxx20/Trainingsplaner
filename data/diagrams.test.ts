import { describe, expect, it } from "vitest";
import { DIAGRAMS } from "./diagrams";
import { EXERCISES } from "./exercises";
import { smoothPath } from "../src/components/rink-diagram";

describe("Eisfeld-Skizzen", () => {
  it("mindestens 15 Übungen haben eine Skizze, alle zu existierenden Übungen", () => {
    const ids = new Set(EXERCISES.map((e) => e.id));
    const keys = Object.keys(DIAGRAMS);
    expect(keys.length).toBeGreaterThanOrEqual(15);
    expect(keys.filter((k) => !ids.has(k))).toEqual([]);
  });

  it("alle Punkte liegen auf dem Eis und im sichtbaren Ausschnitt", () => {
    for (const [id, d] of Object.entries(DIAGRAMS)) {
      const minX = d.view === "half" ? 99 : 0;
      const pts = [...d.markers.map((m) => m.at), ...d.paths.flatMap((p) => p.points)];
      for (const [x, y] of pts) {
        expect(x, `${id}: x=${x}`).toBeGreaterThanOrEqual(minX);
        expect(x, `${id}: x=${x}`).toBeLessThanOrEqual(200);
        expect(y, `${id}: y=${y}`).toBeGreaterThanOrEqual(0);
        expect(y, `${id}: y=${y}`).toBeLessThanOrEqual(85);
      }
      expect(d.caption.length, id).toBeGreaterThan(10);
      expect(d.paths.every((p) => p.points.length >= 2), id).toBe(true);
    }
  });

  it("Wege werden als glatte Kurven gezeichnet", () => {
    expect(smoothPath([[0, 0], [10, 0]])).toMatch(/^M0 0 C/);
    expect(smoothPath([[0, 0]])).toBe("");
  });
});
