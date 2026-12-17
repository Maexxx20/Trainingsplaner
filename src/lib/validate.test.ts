import { describe, expect, it } from "vitest";
import { id, int, oneOf, text } from "./validate";

describe("validate", () => {
  it("text: trimmt, entfernt Steuerzeichen, lehnt zu lange und fehlende Werte ab", () => {
    expect(text("  EHC\u0007 Test ", 20, "Name")).toBe("EHC Test");
    expect(text("Zeile 1\nZeile 2", 20, "Notiz")).toBe("Zeile 1\nZeile 2");
    expect(() => text("x".repeat(21), 20, "Name")).toThrow("zu lang");
    expect(() => text("", 20, "den Namen", { required: true })).toThrow("Bitte den Namen angeben.");
    expect(() => text({ a: 1 }, 20, "Name")).toThrow("ungültig");
    expect(text(null, 20, "Name")).toBe("");
  });

  it("int: nur ganze Zahlen im Bereich", () => {
    expect(int("12", 1, 20, "Dauer")).toBe(12);
    expect(int(5, 1, 20, "Dauer")).toBe(5);
    expect(() => int("1.5", 1, 20, "Dauer")).toThrow();
    expect(() => int(0, 1, 20, "Dauer")).toThrow();
    expect(() => int("abc", 1, 20, "Dauer")).toThrow();
  });

  it("oneOf und id", () => {
    expect(oneOf("goalie", ["skater", "goalie"] as const, "Rolle")).toBe("goalie");
    expect(() => oneOf("admin", ["skater", "goalie"] as const, "Rolle")).toThrow();
    expect(id("a1b2-c3_d")).toBe("a1b2-c3_d");
    expect(() => id("x'; drop table")).toThrow();
    expect(() => id("")).toThrow();
  });
});
