import { describe, expect, it } from "vitest";
import { EXERCISES } from "../../../data/exercises";
import type { Exercise, Focus } from "../types";
import {
  adjustDuration,
  fitDurations,
  generatePlan,
  isEligible,
  longestHardStreak,
  matchesFocus,
  moveItem,
  replaceItem,
  replacementOptions,
  validatePlan,
} from "./generate-plan";
import type { GeneratedPlan, GeneratorInput } from "./types";
import { getGenerator, ruleBasedGenerator } from ".";

const FOCI: Focus[] = ["mixed", "passing", "buildup", "shooting", "special_teams", "skating", "goalie"];

function gen(partial: Partial<GeneratorInput>) {
  return generatePlan({
    fieldPlayers: 14,
    goalies: 2,
    iceTimeMinutes: 60,
    focus: "mixed",
    exercises: EXERCISES,
    seed: 42,
    ...partial,
  });
}

function expectOk(partial: Partial<GeneratorInput>): GeneratedPlan {
  const r = gen(partial);
  if (!r.ok) throw new Error(`Plan erwartet, bekam Fehler: ${r.error}`);
  return r.plan;
}

/** Prüft alle harten Regeln an einem fertigen Plan */
function expectValid(plan: GeneratedPlan) {
  const { items } = plan;
  expect(items.length).toBeGreaterThanOrEqual(3);
  // Summe = Eiszeit
  expect(items.reduce((s, i) => s + i.durationMinutes, 0)).toBe(plan.totalMinutes);
  // Startminuten lückenlos
  let t = 0;
  for (const i of items) {
    expect(i.startMinute).toBe(t);
    t += i.durationMinutes;
  }
  // Aufwärmen am Anfang, Spielform/Abschluss am Schluss
  expect(items[0].exercise.category).toBe("warmup");
  expect(["game", "cooldown"]).toContain(items[items.length - 1].exercise.category);
  // Hauptteil dazwischen
  expect(items.slice(1, -1).some((i) => i.exercise.category === "main")).toBe(true);
  // Dauern innerhalb min/max
  for (const i of items) {
    expect(i.durationMinutes).toBeGreaterThanOrEqual(i.exercise.durationMin);
    expect(i.durationMinutes).toBeLessThanOrEqual(i.exercise.durationMax);
    expect(Number.isInteger(i.durationMinutes)).toBe(true);
  }
  // Anforderungen erfüllt
  for (const i of items) {
    expect(isEligible(i.exercise, plan.fieldPlayers, plan.goalies)).toBe(true);
  }
  // Keine Übung doppelt
  const ids = items.map((i) => i.exercise.id);
  expect(new Set(ids).size).toBe(ids.length);
  // Nie drei harte Übungen hintereinander
  expect(longestHardStreak(items.map((i) => i.exercise))).toBeLessThan(3);
  // Validierung findet nichts
  expect(validatePlan(items, { ...plan, iceTimeMinutes: plan.totalMinutes })).toEqual([]);
}

describe("generatePlan – Grundregeln", () => {
  it("erstellt einen gültigen 60-Minuten-Plan", () => {
    const plan = expectOk({});
    expectValid(plan);
    expect(plan.totalMinutes).toBe(60);
  });

  it("ist mit gleichem Seed deterministisch", () => {
    const a = expectOk({ seed: 7 });
    const b = expectOk({ seed: 7 });
    expect(a.items.map((i) => [i.exercise.id, i.durationMinutes])).toEqual(
      b.items.map((i) => [i.exercise.id, i.durationMinutes]),
    );
  });

  it("liefert mit anderem Seed einen anderen Plan (Neu generieren)", () => {
    const signatures = new Set(
      Array.from({ length: 10 }, (_, s) => expectOk({ seed: s + 1 }).items.map((i) => i.exercise.id).join(",")),
    );
    expect(signatures.size).toBeGreaterThan(5);
  });

  it("gibt den verwendeten Seed zurück, auch ohne Vorgabe", () => {
    const r = generatePlan({ fieldPlayers: 12, goalies: 1, iceTimeMinutes: 60, focus: "mixed", exercises: EXERCISES });
    expect(r.ok).toBe(true);
    if (r.ok) {
      const again = generatePlan({
        fieldPlayers: 12,
        goalies: 1,
        iceTimeMinutes: 60,
        focus: "mixed",
        exercises: EXERCISES,
        seed: r.plan.seed,
      });
      expect(again.ok && again.plan.items.map((i) => i.exercise.id)).toEqual(r.plan.items.map((i) => i.exercise.id));
    }
  });

  it("hängt ab 50 Minuten einen Cooldown nach der Spielform an", () => {
    const plan = expectOk({ iceTimeMinutes: 75 });
    const cats = plan.items.map((i) => i.exercise.category);
    expect(cats[cats.length - 1]).toBe("cooldown");
    expect(cats[cats.length - 2]).toBe("game");
  });

  it("endet bei kurzer Eiszeit mit der Spielform", () => {
    const plan = expectOk({ iceTimeMinutes: 30 });
    expect(plan.items[plan.items.length - 1].exercise.category).toBe("game");
  });
});

describe("generatePlan – Fokus", () => {
  it.each(FOCI.filter((f) => f !== "mixed"))("gewichtet den Hauptteil nach Fokus %s", (focus) => {
    let matching = 0;
    let all = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const plan = expectOk({ focus, seed });
      const main = plan.items.filter((i) => i.exercise.category === "main");
      // mindestens eine Hauptübung immer im Fokus
      expect(main.some((i) => matchesFocus(i.exercise, focus))).toBe(true);
      main.forEach((i) => {
        all += i.durationMinutes;
        if (matchesFocus(i.exercise, focus)) matching += i.durationMinutes;
      });
    }
    expect(matching / all).toBeGreaterThan(0.55);
  });

  it("mischt bei 'gemischt' verschiedene Schwerpunkte", () => {
    const plan = expectOk({ focus: "mixed", iceTimeMinutes: 90, seed: 3 });
    const tags = new Set(plan.items.filter((i) => i.exercise.category === "main").flatMap((i) => i.exercise.focus));
    expect(tags.size).toBeGreaterThanOrEqual(3);
  });

  it("weicht bei Goalie-Fokus ohne Goalie auf gemischt aus", () => {
    const plan = expectOk({ focus: "goalie", goalies: 0 });
    expect(plan.effectiveFocus).toBe("mixed");
    expect(plan.warnings.join(" ")).toMatch(/Goalie/);
    expectValid(plan);
  });
});

describe("generatePlan – Sonderfälle", () => {
  it("funktioniert ohne Goalie", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const plan = expectOk({ goalies: 0, seed });
      expectValid(plan);
      expect(plan.items.every((i) => i.exercise.goalies === 0)).toBe(true);
    }
  });

  it("funktioniert mit sehr wenigen Spielern (4 Feldspieler, 1 Goalie)", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const plan = expectOk({ fieldPlayers: 4, goalies: 1, seed });
      expectValid(plan);
      expect(plan.items.every((i) => i.exercise.minPlayers <= 4)).toBe(true);
    }
  });

  it("funktioniert mit 4 Feldspielern ohne Goalie", () => {
    for (const focus of FOCI) {
      expectValid(expectOk({ fieldPlayers: 4, goalies: 0, focus }));
    }
  });

  it("funktioniert mit sehr vielen Spielern (25 Feldspieler, 2 Goalies)", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const plan = expectOk({ fieldPlayers: 25, goalies: 2, seed });
      expectValid(plan);
      expect(plan.warnings.join(" ")).toMatch(/Grosse Gruppe/);
    }
  });

  it("funktioniert mit kurzer Eiszeit (30 Minuten)", () => {
    for (const focus of FOCI) {
      for (let seed = 1; seed <= 5; seed++) expectValid(expectOk({ iceTimeMinutes: 30, focus, seed }));
    }
  });

  it("funktioniert mit langer Eiszeit (120 Minuten)", () => {
    expectValid(expectOk({ iceTimeMinutes: 120 }));
  });

  it("funktioniert mit einem einzigen Feldspieler und Goalie", () => {
    const r = gen({ fieldPlayers: 1, goalies: 1 });
    // Mit nur einem Spieler gibt es keine Spielform, aber einen Abschluss-Cooldown
    expect(r.ok).toBe(true);
    if (r.ok) expectValid(r.plan);
  });

  it("meldet fehlende Feldspieler verständlich", () => {
    const r = gen({ fieldPlayers: 0 });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.code).toBe("invalid_input");
      expect(r.error).toMatch(/Feldspieler/);
    }
  });

  it("meldet zu kurze Eiszeit verständlich", () => {
    const r = gen({ iceTimeMinutes: 10 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("too_short");
  });

  it("meldet zu viele Spieler verständlich statt abzustürzen", () => {
    const r = gen({ fieldPlayers: 45 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/45 Feldspieler/);
  });

  it("meldet ungültige Eingaben", () => {
    expect(gen({ goalies: -1 }).ok).toBe(false);
    expect(gen({ iceTimeMinutes: Number.NaN }).ok).toBe(false);
    expect(gen({ iceTimeMinutes: 500 }).ok).toBe(false);
  });

  it("meldet, wenn die Übungssammlung leer ist", () => {
    const r = gen({ exercises: [] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("no_warmup");
  });

  it("meldet fehlende Spielform/Abschluss", () => {
    const r = gen({ exercises: EXERCISES.filter((e) => e.category !== "game" && e.category !== "cooldown") });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("no_final");
  });

  it("meldet, wenn die Übungen die Eiszeit nicht füllen können", () => {
    const few = [
      EXERCISES.find((e) => e.category === "warmup")!,
      EXERCISES.find((e) => e.id === "m-handgelenkschuss")!,
      EXERCISES.find((e) => e.category === "cooldown" && e.goalies === 0)!,
    ];
    const r = gen({ exercises: few, iceTimeMinutes: 90 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("too_long");
  });

  it("entzerrt intensive Übungen auch bei lauter harten Hauptübungen", () => {
    const hardOnly = EXERCISES.filter((e) => e.category !== "main" || e.intensity === 3);
    for (let seed = 1; seed <= 15; seed++) {
      const r = gen({ exercises: hardOnly, seed, iceTimeMinutes: 60 });
      if (r.ok) {
        const streak = longestHardStreak(r.plan.items.map((i) => i.exercise));
        if (streak >= 3) expect(r.plan.warnings.join(" ")).toMatch(/intensiven/);
      }
    }
  });
});

describe("generatePlan – Abwechslung", () => {
  it("nimmt nie zwei Übungen derselben Familie in einen Plan", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const plan = expectOk({ focus: "shooting", iceTimeMinutes: 75, seed });
      const fams = plan.items.map((i) => i.exercise.family).filter(Boolean);
      expect(new Set(fams).size).toBe(fams.length);
    }
  });

  it("bietet beim Tauschen keine Übung derselben Familie an", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const plan = expectOk({ focus: "shooting", iceTimeMinutes: 75, seed });
      plan.items.forEach((_, idx) => {
        const others = plan.items.filter((__, j) => j !== idx).map((i) => i.exercise.family).filter(Boolean);
        for (const o of replacementOptions(plan.items, idx, { ...plan, exercises: EXERCISES })) {
          if (o.family) expect(others).not.toContain(o.family);
        }
      });
    }
  });
});

describe("generatePlan – breiter Zufallstest", () => {
  it("hält bei vielen Kombinationen alle Regeln ein oder meldet einen Fehler", () => {
    let ok = 0;
    for (const fieldPlayers of [2, 3, 4, 6, 8, 10, 14, 18, 22, 25, 30]) {
      for (const goalies of [0, 1, 2, 3]) {
        for (const iceTimeMinutes of [30, 45, 50, 60, 75, 90]) {
          for (const focus of FOCI) {
            const r = gen({ fieldPlayers, goalies, iceTimeMinutes, focus, seed: fieldPlayers * 31 + iceTimeMinutes });
            if (r.ok) {
              expectValid(r.plan);
              ok++;
            } else {
              expect(r.error.length).toBeGreaterThan(10);
            }
          }
        }
      }
    }
    // Fast alle realistischen Kombinationen ergeben einen Plan
    expect(ok).toBeGreaterThan(11 * 4 * 6 * 7 * 0.95);
  });
});

describe("Plan bearbeiten", () => {
  const base = expectOk({ seed: 11 });

  it("verschiebt Übungen und rechnet Startminuten neu", () => {
    const moved = moveItem(base.items, 1, 2);
    expect(moved[2].exercise.id).toBe(base.items[1].exercise.id);
    expect(moved[1].exercise.id).toBe(base.items[2].exercise.id);
    expect(moved[1].startMinute).toBe(base.items[0].durationMinutes);
    expect(moved.reduce((s, i) => s + i.durationMinutes, 0)).toBe(60);
  });

  it("ignoriert ungültige Verschiebungen", () => {
    expect(moveItem(base.items, 0, -1)).toBe(base.items);
    expect(moveItem(base.items, 0, base.items.length)).toBe(base.items);
  });

  it("validatePlan erkennt fehlendes Aufwärmen nach dem Verschieben", () => {
    const moved = moveItem(base.items, 0, 1);
    expect(validatePlan(moved, { ...base, iceTimeMinutes: 60 }).join(" ")).toMatch(/Aufwärmen/);
  });

  it("bietet passende Ersatzübungen derselben Kategorie an", () => {
    const idx = base.items.findIndex((i) => i.exercise.category === "main");
    const options = replacementOptions(base.items, idx, { ...base, exercises: EXERCISES });
    expect(options.length).toBeGreaterThan(5);
    const used = new Set(base.items.map((i) => i.exercise.id));
    for (const o of options) {
      expect(o.category).toBe("main");
      expect(used.has(o.id)).toBe(false);
      expect(isEligible(o, base.fieldPlayers, base.goalies)).toBe(true);
    }
  });

  it("tauscht eine Übung aus und hält die Eiszeit ein", () => {
    const idx = base.items.findIndex((i) => i.exercise.category === "main");
    const [option] = replacementOptions(base.items, idx, { ...base, exercises: EXERCISES });
    const next = replaceItem(base.items, idx, option)!;
    expect(next).not.toBeNull();
    expect(next[idx].exercise.id).toBe(option.id);
    expect(next.reduce((s, i) => s + i.durationMinutes, 0)).toBe(60);
    for (const i of next) {
      expect(i.durationMinutes).toBeGreaterThanOrEqual(i.exercise.durationMin);
      expect(i.durationMinutes).toBeLessThanOrEqual(i.exercise.durationMax);
    }
  });

  it("passt Dauern an und gleicht mit anderen Übungen aus", () => {
    const idx = base.items.findIndex(
      (i) => i.exercise.category === "main" && i.durationMinutes < i.exercise.durationMax,
    );
    const next = adjustDuration(base.items, idx, 1)!;
    expect(next).not.toBeNull();
    expect(next[idx].durationMinutes).toBe(base.items[idx].durationMinutes + 1);
    expect(next.reduce((s, i) => s + i.durationMinutes, 0)).toBe(60);
  });

  it("verweigert Dauern ausserhalb von min/max", () => {
    const item = base.items[0];
    expect(adjustDuration(base.items, 0, item.exercise.durationMax - item.durationMinutes + 1)).toBeNull();
  });
});

describe("fitDurations", () => {
  it("trifft die Summe genau", () => {
    const d = fitDurations(
      [
        { min: 5, max: 8, preferred: 6, priority: 1 },
        { min: 10, max: 15, preferred: 12, priority: 0 },
      ],
      21,
    )!;
    expect(d[0] + d[1]).toBe(21);
  });

  it("liefert null, wenn die Summe unerreichbar ist", () => {
    expect(fitDurations([{ min: 5, max: 8, preferred: 6, priority: 0 }], 9)).toBeNull();
    expect(fitDurations([{ min: 5, max: 8, preferred: 6, priority: 0 }], 4)).toBeNull();
    expect(fitDurations([], 4)).toBeNull();
  });
});

describe("Generator-Schnittstelle", () => {
  it("liefert den regelbasierten Generator", async () => {
    expect(getGenerator().id).toBe("rule-based");
    expect(getGenerator("gibt-es-nicht")).toBe(ruleBasedGenerator);
    const r = await ruleBasedGenerator.generate({
      fieldPlayers: 10,
      goalies: 1,
      iceTimeMinutes: 45,
      focus: "passing",
      exercises: EXERCISES as Exercise[],
      seed: 1,
    });
    expect(r.ok).toBe(true);
  });
});
