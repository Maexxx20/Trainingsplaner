import { beforeEach, describe, expect, it } from "vitest";
import { hit, rateLimitMessage, resetRateLimits } from "./rate-limit";
import { int, oneOf, text } from "./validate";

describe("Rate-Limit", () => {
  beforeEach(() => resetRateLimits());
  const rule = { max: 3, windowMs: 60_000 };

  it("erlaubt bis zur Grenze, dann nicht mehr", () => {
    const t = 1_000_000;
    expect(hit("x", "a", rule, t).ok).toBe(true);
    expect(hit("x", "a", rule, t + 1).ok).toBe(true);
    expect(hit("x", "a", rule, t + 2).remaining).toBe(0);
    const blocked = hit("x", "a", rule, t + 3);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBe(60);
    expect(rateLimitMessage(blocked)).toMatch(/1 Minute/);
  });

  it("zählt pro Person und Bereich getrennt und gibt nach dem Fenster wieder frei", () => {
    const t = 2_000_000;
    for (let i = 0; i < 3; i++) hit("x", "a", rule, t);
    expect(hit("x", "b", rule, t).ok).toBe(true);
    expect(hit("y", "a", rule, t).ok).toBe(true);
    expect(hit("x", "a", rule, t + 60_001).ok).toBe(true);
  });
});

describe("Eingabeprüfung", () => {
  it("text: Pflicht, Länge, Typ, Steuerzeichen", () => {
    expect(text("  Hallo ", 10, "Name")).toBe("Hallo");
    expect(() => text("", 10, "den Namen", { required: true })).toThrow(/Bitte den Namen/);
    expect(() => text("x".repeat(11), 10, "Name")).toThrow(/höchstens 10/);
    expect(() => text({}, 10, "Name")).toThrow(/ungültig/);
    expect(text("a\u0000b", 10, "Name")).toBe("ab");
  });
  it("int und oneOf", () => {
    expect(int("12", 0, 99, "Nummer")).toBe(12);
    expect(() => int(1.5, 0, 99, "Nummer")).toThrow();
    expect(() => int(100, 0, 99, "Nummer")).toThrow(/zwischen 0 und 99/);
    expect(oneOf("goalie", ["skater", "goalie"] as const, "Rolle")).toBe("goalie");
    expect(() => oneOf("coach", ["skater", "goalie"] as const, "Rolle")).toThrow();
  });
});
