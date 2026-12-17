import { describe, expect, it } from "vitest";
import { coverage, de, format, getMessages, keyPaths } from "./index";
import { fr } from "./messages/fr";
import { FOCUS_LABELS, ROLE_LABELS } from "@/lib/labels";

describe("Mehrsprachigkeit", () => {
  it("Deutsch ist vollständig: alle Texte gesetzt (ausser bewusst leeren Hinweisen)", () => {
    const empty = keyPaths(de).filter((path) => {
      const value = path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], de);
      return value === "";
    });
    expect(empty).toEqual(["footer.partial"]);
  });

  it("Französisch hat keine Schlüssel, die es im Deutschen nicht gibt", () => {
    const deKeys = new Set(keyPaths(de));
    expect(keyPaths(fr).filter((k) => !deKeys.has(k))).toEqual([]);
  });

  it("fehlende französische Texte fallen auf Deutsch zurück", () => {
    const m = getMessages("fr");
    expect(m.nav.team).toBe("Équipe");
    expect(m.labels.category.warmup).toBe("Aufwärmen");
    expect(m.reminder.cta).toBe(de.reminder.cta);
    expect(coverage("de")).toBe(1);
    expect(coverage("fr")).toBeGreaterThan(0.4);
    expect(coverage("fr")).toBeLessThan(1);
  });

  it("bestehende Beschriftungen kommen aus dem deutschen Wörterbuch", () => {
    expect(FOCUS_LABELS).toEqual(de.labels.focus);
    expect(ROLE_LABELS).toEqual(de.labels.role);
  });

  it("Platzhalter werden ersetzt", () => {
    expect(format(de.reminder.subject, { time: "19:30" })).toBe("Training morgen (19:30 Uhr): bitte an- oder abmelden");
    expect(format("{a} {b}", { a: 1 })).toBe("1 {b}");
  });
});
