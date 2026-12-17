// Regelbasierter Trainingsgenerator. Reine Funktionen, keine Seiteneffekte.
//
// Regeln:
//  1. Nur Übungen, deren Spieler- und Goalie-Anforderungen erfüllt sind.
//  2. Aufwärmen am Anfang, Spielform (und bei genug Zeit ein kurzer Cooldown) am Schluss.
//  3. Hauptteil gewichtet nach Fokus.
//  4. Summe der Minuten = Eiszeit; jede Dauer liegt innerhalb min/max der Übung.
//  5. Keine Übung doppelt.
//  6. Nie drei intensive Übungen (Intensität 3) hintereinander.
//  7. Gleicher Seed = gleicher Plan, anderer Seed = (meist) anderer Plan.

import type { Exercise, Focus } from "../types";
import { createRng, randomSeed, shuffle, weightedPick, type Rng } from "./random";
import type { GeneratedPlan, GeneratorInput, GeneratorResult, PlanItem } from "./types";

export const MIN_ICE_TIME = 15;
export const MAX_ICE_TIME = 180;
/** Ab dieser Eiszeit gibt es nach der Spielform noch einen Cooldown */
export const COOLDOWN_FROM_MINUTES = 50;
/** Wahrscheinlichkeit, dass eine Hauptteil-Übung aus dem gewählten Fokus kommt */
const FOCUS_SHARE = 0.75;

type Slot = "warmup" | "main" | "final";

interface Draft {
  exercise: Exercise;
  slot: Slot;
  duration: number;
}

// --------------------------------------------------------------------------- Hilfen

export function isEligible(e: Exercise, fieldPlayers: number, goalies: number): boolean {
  return fieldPlayers >= e.minPlayers && fieldPlayers <= e.maxPlayers && goalies >= e.goalies;
}

export function matchesFocus(e: Exercise, focus: Focus): boolean {
  return focus !== "mixed" && (e.focus as Focus[]).includes(focus);
}

/** IDs und Familien, die schon im Plan sind */
function usedKeys(list: Exercise[]): Set<string> {
  const keys = new Set<string>();
  for (const e of list) {
    keys.add(`id:${e.id}`);
    if (e.family) keys.add(`fam:${e.family}`);
  }
  return keys;
}

function isUsed(e: Exercise, keys: Set<string>): boolean {
  return keys.has(`id:${e.id}`) || (!!e.family && keys.has(`fam:${e.family}`));
}

const preferred = (e: Exercise) => Math.round((e.durationMin + e.durationMax) / 2);

function describeGroup(fieldPlayers: number, goalies: number): string {
  const fp = fieldPlayers === 1 ? "1 Feldspieler" : `${fieldPlayers} Feldspieler`;
  const g = goalies === 0 ? "ohne Goalie" : goalies === 1 ? "mit 1 Goalie" : `mit ${goalies} Goalies`;
  return `${fp} ${g}`;
}

/**
 * Verteilt die Eiszeit auf die Übungen. Startet bei den Wunschdauern und gleicht Minute für
 * Minute aus, bis die Summe stimmt. Liefert null, wenn die Summe nicht erreichbar ist.
 * Priorität: zuerst Hauptteil, dann Schlussteil, dann Aufwärmen.
 */
export function fitDurations(
  items: { min: number; max: number; preferred: number; priority: number }[],
  total: number,
): number[] | null {
  const sumMin = items.reduce((s, i) => s + i.min, 0);
  const sumMax = items.reduce((s, i) => s + i.max, 0);
  if (total < sumMin || total > sumMax || items.length === 0) return null;

  const d = items.map((i) => Math.min(i.max, Math.max(i.min, i.preferred)));
  let diff = total - d.reduce((s, x) => s + x, 0);
  const order = items.map((_, idx) => idx).sort((a, b) => items[a].priority - items[b].priority || a - b);

  while (diff !== 0) {
    let changed = false;
    for (const idx of order) {
      if (diff === 0) break;
      if (diff > 0 && d[idx] < items[idx].max) {
        d[idx]++;
        diff--;
        changed = true;
      } else if (diff < 0 && d[idx] > items[idx].min) {
        d[idx]--;
        diff++;
        changed = true;
      }
    }
    if (!changed) return null; // sollte durch die Prüfung oben nicht passieren
  }
  return d;
}

const SLOT_PRIORITY: Record<Slot, number> = { main: 0, final: 1, warmup: 2 };

function fitDraft(drafts: Draft[], total: number): Draft[] | null {
  const durations = fitDurations(
    drafts.map((x) => ({
      min: x.exercise.durationMin,
      max: x.exercise.durationMax,
      preferred: x.duration,
      // Cooldown möglichst kurz halten: zuletzt anpassen
      priority: x.exercise.category === "cooldown" ? 3 : SLOT_PRIORITY[x.slot],
    })),
    total,
  );
  return durations ? drafts.map((x, i) => ({ ...x, duration: durations[i] })) : null;
}

/** Zählt die längste Folge von Übungen mit Intensität 3 */
export function longestHardStreak(exercises: Exercise[]): number {
  let best = 0;
  let run = 0;
  for (const e of exercises) {
    run = e.intensity === 3 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/**
 * Ordnet die Hauptteil-Übungen so, dass zusammen mit Aufwärmen und Schlussteil nie drei
 * intensive Übungen hintereinander kommen. Probiert zufällige Reihenfolgen per Backtracking.
 */
function arrangeMain(before: Exercise[], main: Draft[], after: Exercise[], rng: Rng): Draft[] | null {
  const pool = shuffle(main, rng);
  const result: Draft[] = [];
  const used = new Array(pool.length).fill(false);
  let steps = 0;

  const ok = (seq: Exercise[]) => longestHardStreak(seq) < 3;

  const dfs = (): boolean => {
    if (++steps > 5000) return false;
    if (result.length === pool.length) {
      return ok([...before, ...result.map((r) => r.exercise), ...after]);
    }
    for (let i = 0; i < pool.length; i++) {
      if (used[i]) continue;
      const seq = [...before, ...result.map((r) => r.exercise), pool[i].exercise];
      if (!ok(seq)) continue;
      used[i] = true;
      result.push(pool[i]);
      if (dfs()) return true;
      result.pop();
      used[i] = false;
    }
    return false;
  };

  return dfs() ? result : null;
}

// --------------------------------------------------------------------------- Generator

export function generatePlan(input: GeneratorInput): GeneratorResult {
  const { exercises } = input;
  const fieldPlayers = Math.floor(input.fieldPlayers);
  const goalies = Math.floor(input.goalies);
  const total = Math.floor(input.iceTimeMinutes);
  const seed = input.seed ?? randomSeed();
  const rng = createRng(seed);
  const warnings: string[] = [];

  // ---- Eingaben prüfen
  if (!Number.isFinite(fieldPlayers) || fieldPlayers < 1) {
    return {
      ok: false,
      code: "invalid_input",
      error: "Es ist kein Feldspieler angemeldet. Ohne Feldspieler lässt sich kein Training planen.",
    };
  }
  if (!Number.isFinite(goalies) || goalies < 0) {
    return { ok: false, code: "invalid_input", error: "Die Anzahl Goalies ist ungültig." };
  }
  if (!Number.isFinite(total) || total < MIN_ICE_TIME) {
    return {
      ok: false,
      code: "too_short",
      error: `Die Eiszeit ist zu kurz. Für einen Plan braucht es mindestens ${MIN_ICE_TIME} Minuten.`,
    };
  }
  if (total > MAX_ICE_TIME) {
    return {
      ok: false,
      code: "too_long",
      error: `Mehr als ${MAX_ICE_TIME} Minuten Eiszeit werden nicht unterstützt.`,
    };
  }

  let focus: Focus = input.focus;
  if (focus === "goalie" && goalies === 0) {
    warnings.push("Ohne Goalie ist ein Goalie-lastiges Training nicht möglich. Der Plan ist gemischt.");
    focus = "mixed";
  }

  // ---- Passende Übungen
  const eligible = exercises.filter((e) => isEligible(e, fieldPlayers, goalies));
  const warmups = eligible.filter((e) => e.category === "warmup");
  const mains = eligible.filter((e) => e.category === "main");
  const games = eligible.filter((e) => e.category === "game");
  const cooldowns = eligible.filter((e) => e.category === "cooldown");
  const group = describeGroup(fieldPlayers, goalies);

  if (warmups.length === 0) {
    return { ok: false, code: "no_warmup", error: `Für ${group} gibt es keine passende Aufwärmübung.` };
  }
  if (mains.length === 0) {
    return { ok: false, code: "no_main", error: `Für ${group} gibt es keine passende Übung für den Hauptteil.` };
  }
  if (games.length === 0 && cooldowns.length === 0) {
    return {
      ok: false,
      code: "no_final",
      error: `Für ${group} gibt es keine passende Spielform oder Abschlussübung.`,
    };
  }
  if (focus !== "mixed" && !mains.some((e) => matchesFocus(e, focus))) {
    warnings.push("Für diesen Fokus passt bei dieser Gruppengrösse keine Übung. Der Hauptteil ist gemischt.");
  }

  const tagWeight = (e: Exercise) => (matchesFocus(e, focus) ? 3 : 1) * (goalies > 0 && e.goalies > 0 ? 1.3 : 1);

  // ---- Aufwärmen und Schluss
  const warmup = weightedPick(warmups, tagWeight, rng)!;
  const finals: Draft[] = [];
  const game = weightedPick(games, tagWeight, rng);
  if (game) finals.push({ exercise: game, slot: "final", duration: preferred(game) });
  const finalKeys = usedKeys([warmup, ...(game ? [game] : [])]);
  const cooldown = weightedPick(
    cooldowns.filter((e) => !isUsed(e, finalKeys)),
    // Cooldown soll ruhig und abwechslungsreich sein: andere Tags als die Spielform bevorzugen
    (e) => (game && e.focus.some((t) => game.focus.includes(t)) ? 0.5 : 1),
    rng,
  );
  if (cooldown && (!game || total >= COOLDOWN_FROM_MINUTES)) {
    finals.push({ exercise: cooldown, slot: "final", duration: cooldown.durationMin });
  }

  const drafts = (): Draft[] => [
    { exercise: warmup, slot: "warmup", duration: preferred(warmup) },
    ...main,
    ...finals,
  ];
  const sum = (key: "min" | "max" | "pref") =>
    drafts().reduce(
      (s, x) => s + (key === "min" ? x.exercise.durationMin : key === "max" ? x.exercise.durationMax : x.duration),
      0,
    );

  const main: Draft[] = [];

  // Zu wenig Zeit für Aufwärmen + Schluss + eine Hauptübung? Dann Cooldown weglassen.
  const minMain = Math.min(...mains.map((e) => e.durationMin));
  while (sum("min") + minMain > total && finals.length > 1) finals.pop();
  if (sum("min") + minMain > total) {
    const needed = sum("min") + minMain;
    return {
      ok: false,
      code: "too_short",
      error: `Die Eiszeit ist zu kurz: Für Aufwärmen, Hauptteil und Spielform braucht es bei ${group} mindestens ${needed} Minuten.`,
    };
  }

  // ---- Hauptteil auswählen
  const usedTags = new Map<string, number>();
  const pickMain = (): boolean => {
    const used = usedKeys(drafts().map((x) => x.exercise));
    const budget = total - sum("min");
    const candidates = mains.filter((e) => !isUsed(e, used) && e.durationMin <= budget);
    if (candidates.length === 0) return false;

    // Nicht mehr als die Hälfte der Hauptübungen sehr intensiv
    const hardCount = main.filter((x) => x.exercise.intensity === 3).length;
    const softEnough = candidates.filter((e) => e.intensity < 3 || hardCount < Math.ceil((main.length + 1) / 2));
    const pool = softEnough.length ? softEnough : candidates;

    const focused = pool.filter((e) => matchesFocus(e, focus));
    const others = pool.filter((e) => !matchesFocus(e, focus));
    const fromFocus = focus !== "mixed" && focused.length > 0 && (others.length === 0 || rng() < FOCUS_SHARE);
    const source = fromFocus ? focused : focus === "mixed" ? pool : others.length ? others : focused;

    const variety = (e: Exercise) => {
      const overlap = e.focus.reduce((s, t) => s + (usedTags.get(t) ?? 0), 0);
      return 1 / (1 + overlap * (focus === "mixed" ? 0.8 : 0.3));
    };
    const pick = weightedPick(source, (e) => variety(e) * (goalies > 0 && e.goalies > 0 ? 1.3 : 1), rng);
    if (!pick) return false;
    pick.focus.forEach((t) => usedTags.set(t, (usedTags.get(t) ?? 0) + 1));
    main.push({ exercise: pick, slot: "main", duration: preferred(pick) });
    return true;
  };

  // Erste Hauptübung im Fokus, wenn möglich
  if (focus !== "mixed") {
    const used = usedKeys(drafts().map((x) => x.exercise));
    const focusedFirst = mains.filter(
      (e) => matchesFocus(e, focus) && !isUsed(e, used) && e.durationMin <= total - sum("min"),
    );
    const first = weightedPick(focusedFirst, () => 1, rng);
    if (first) {
      first.focus.forEach((t) => usedTags.set(t, (usedTags.get(t) ?? 0) + 1));
      main.push({ exercise: first, slot: "main", duration: preferred(first) });
    }
  }
  // Auffüllen, bis die Wunschdauern ungefähr die Eiszeit ergeben ...
  while (total - sum("pref") > 4 && pickMain());
  if (main.length === 0) pickMain();
  // ... und notfalls weiter, bis die Maximaldauern reichen
  while (sum("max") < total && pickMain());

  if (sum("max") < total) {
    return {
      ok: false,
      code: "too_long",
      error: `Für ${total} Minuten gibt es bei ${group} nicht genug verschiedene Übungen. Bitte Eiszeit kürzen.`,
    };
  }

  // ---- Reihenfolge nach Intensität
  let arranged = arrangeMain(
    [warmup],
    main,
    finals.map((f) => f.exercise),
    rng,
  );
  if (!arranged) {
    // Eine harte Hauptübung durch eine weniger intensive ersetzen und neu versuchen
    for (let attempt = 0; attempt < 5 && !arranged; attempt++) {
      const hardIdx = main.findIndex((x) => x.exercise.intensity === 3);
      if (hardIdx < 0) break;
      const used = usedKeys(drafts().map((x) => x.exercise));
      const swap = shuffle(
        mains.filter((e) => !isUsed(e, used) && e.intensity < 3),
        rng,
      ).find((e) => {
        const trial = [...main];
        trial[hardIdx] = { exercise: e, slot: "main", duration: preferred(e) };
        const mins = trial.reduce((s, x) => s + x.exercise.durationMin, 0);
        const maxs = trial.reduce((s, x) => s + x.exercise.durationMax, 0);
        const rest = sum("min") - main.reduce((s, x) => s + x.exercise.durationMin, 0);
        const restMax = sum("max") - main.reduce((s, x) => s + x.exercise.durationMax, 0);
        return rest + mins <= total && restMax + maxs >= total;
      });
      if (!swap) break;
      main[hardIdx] = { exercise: swap, slot: "main", duration: preferred(swap) };
      arranged = arrangeMain([warmup], main, finals.map((f) => f.exercise), rng);
    }
  }
  if (!arranged) {
    arranged = main;
    warnings.push("Es liessen sich nicht alle intensiven Übungen entzerren. Bitte Reihenfolge prüfen.");
  }

  const ordered: Draft[] = [
    { exercise: warmup, slot: "warmup", duration: preferred(warmup) },
    ...arranged,
    ...finals,
  ];
  const fitted = fitDraft(ordered, total);
  if (!fitted) {
    return {
      ok: false,
      code: "too_long",
      error: "Die Übungsdauern lassen sich nicht genau auf die Eiszeit verteilen. Bitte Eiszeit anpassen.",
    };
  }

  if (fieldPlayers <= 5) {
    warnings.push("Sehr kleine Gruppe: Spielformen laufen mit wenigen Spielern auf engem Raum.");
  }
  if (fieldPlayers >= 22) {
    warnings.push("Grosse Gruppe: Übungen mit Rotation oder parallel auf beiden Seiten durchführen.");
  }
  if (goalies === 0) {
    warnings.push("Kein Goalie angemeldet: Es sind nur Übungen ohne Goalie im Plan.");
  }

  const plan: GeneratedPlan = {
    items: withStartMinutes(fitted.map((x) => ({ exercise: x.exercise, durationMinutes: x.duration }))),
    totalMinutes: total,
    seed,
    focus: input.focus,
    effectiveFocus: focus,
    fieldPlayers,
    goalies,
    warnings,
  };
  return { ok: true, plan };
}

// --------------------------------------------------------------------------- Bearbeiten

export function withStartMinutes(items: { exercise: Exercise; durationMinutes: number }[]): PlanItem[] {
  let t = 0;
  return items.map((i) => {
    const item = { exercise: i.exercise, durationMinutes: i.durationMinutes, startMinute: t };
    t += i.durationMinutes;
    return item;
  });
}

/** Verschiebt eine Übung in der Reihenfolge und berechnet die Startminuten neu */
export function moveItem(items: PlanItem[], from: number, to: number): PlanItem[] {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return withStartMinutes(next);
}

/** Übungen, die eine bestimmte Position im Plan ersetzen können */
export function replacementOptions(
  items: PlanItem[],
  index: number,
  input: Pick<GeneratorInput, "exercises" | "fieldPlayers" | "goalies" | "focus">,
): Exercise[] {
  const current = items[index]?.exercise;
  if (!current) return [];
  const used = usedKeys(items.filter((_, idx) => idx !== index).map((i) => i.exercise));
  used.add(`id:${current.id}`);
  const categories =
    current.category === "game" || current.category === "cooldown" ? ["game", "cooldown"] : [current.category];
  const total = items.reduce((s, i) => s + i.durationMinutes, 0);
  const othersMin = items.reduce((s, i, idx) => (idx === index ? s : s + i.exercise.durationMin), 0);
  const othersMax = items.reduce((s, i, idx) => (idx === index ? s : s + i.exercise.durationMax), 0);
  return input.exercises
    .filter(
      (e) =>
        !isUsed(e, used) &&
        categories.includes(e.category) &&
        isEligible(e, input.fieldPlayers, input.goalies) &&
        othersMin + e.durationMin <= total &&
        othersMax + e.durationMax >= total,
    )
    .sort(
      (a, b) =>
        Number(matchesFocus(b, input.focus)) - Number(matchesFocus(a, input.focus)) ||
        Number(b.category === current.category) - Number(a.category === current.category) ||
        a.name.localeCompare(b.name, "de"),
    );
}

/**
 * Tauscht eine Übung aus. Die neue Übung übernimmt möglichst die bisherige Dauer;
 * die übrigen Übungen gleichen die Differenz aus. Liefert null, wenn das nicht aufgeht.
 */
export function replaceItem(items: PlanItem[], index: number, exercise: Exercise): PlanItem[] | null {
  const total = items.reduce((s, i) => s + i.durationMinutes, 0);
  const next = items.map((i, idx) => (idx === index ? { ...i, exercise } : i));
  const durations = fitDurations(
    next.map((i, idx) => ({
      min: i.exercise.durationMin,
      max: i.exercise.durationMax,
      preferred: i.durationMinutes,
      // die neue Übung zuerst anpassen, dann der Rest
      priority: idx === index ? 0 : 1,
    })),
    total,
  );
  if (!durations) return null;
  return withStartMinutes(next.map((i, idx) => ({ exercise: i.exercise, durationMinutes: durations[idx] })));
}

/** Ändert die Dauer einer Übung um delta Minuten und gleicht mit den anderen aus */
export function adjustDuration(items: PlanItem[], index: number, delta: number): PlanItem[] | null {
  const target = items[index];
  if (!target) return null;
  const newDuration = target.durationMinutes + delta;
  if (newDuration < target.exercise.durationMin || newDuration > target.exercise.durationMax) return null;
  const total = items.reduce((s, i) => s + i.durationMinutes, 0);
  const others = items
    .map((i, idx) => ({ i, idx }))
    .filter(({ idx }) => idx !== index);
  const durations = fitDurations(
    others.map(({ i }) => ({
      min: i.exercise.durationMin,
      max: i.exercise.durationMax,
      preferred: i.durationMinutes,
      priority: i.exercise.category === "main" ? 0 : 1,
    })),
    total - newDuration,
  );
  if (!durations) return null;
  const result = items.map((i) => ({ exercise: i.exercise, durationMinutes: i.durationMinutes }));
  result[index].durationMinutes = newDuration;
  others.forEach(({ idx }, k) => (result[idx].durationMinutes = durations[k]));
  return withStartMinutes(result);
}

/** Prüft einen (evtl. von Hand geänderten) Plan und liefert Hinweise */
export function validatePlan(
  items: PlanItem[],
  ctx: { iceTimeMinutes: number; fieldPlayers: number; goalies: number },
): string[] {
  const issues: string[] = [];
  if (items.length === 0) return ["Der Plan ist leer."];
  const total = items.reduce((s, i) => s + i.durationMinutes, 0);
  if (total !== ctx.iceTimeMinutes) issues.push(`Der Plan dauert ${total} statt ${ctx.iceTimeMinutes} Minuten.`);
  if (items[0].exercise.category !== "warmup") issues.push("Das Training beginnt nicht mit dem Aufwärmen.");
  const last = items[items.length - 1].exercise.category;
  if (last !== "game" && last !== "cooldown") issues.push("Am Schluss steht keine Spielform oder Abschlussübung.");
  if (longestHardStreak(items.map((i) => i.exercise)) >= 3) {
    issues.push("Drei intensive Übungen folgen direkt aufeinander.");
  }
  const ids = items.map((i) => i.exercise.id);
  if (new Set(ids).size !== ids.length) issues.push("Eine Übung kommt doppelt vor.");
  const families = items.map((i) => i.exercise.family).filter(Boolean);
  if (new Set(families).size !== families.length) issues.push("Zwei sehr ähnliche Übungen sind im Plan.");
  for (const i of items) {
    if (!isEligible(i.exercise, ctx.fieldPlayers, ctx.goalies)) {
      issues.push(`„${i.exercise.name}" passt nicht zur Anzahl Spieler oder Goalies.`);
    }
    if (i.durationMinutes < i.exercise.durationMin || i.durationMinutes > i.exercise.durationMax) {
      issues.push(`„${i.exercise.name}" ist ausserhalb der empfohlenen Dauer.`);
    }
  }
  return issues;
}
