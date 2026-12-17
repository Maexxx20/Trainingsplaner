import { generatePlan } from "./generate-plan";
import type { PlanGenerator } from "./types";

/** Der regelbasierte Standard-Generator */
export const ruleBasedGenerator: PlanGenerator = {
  id: "rule-based",
  label: "Regelbasiert",
  generate: async (input) => generatePlan(input),
};

/**
 * Generatoren, die im Browser laufen. Die KI-Variante ("claude", src/lib/generator/claude.ts)
 * läuft nur auf dem Server über /api/plan-vorschlag, weil sie den API-Key braucht.
 */
export const generators: Record<string, PlanGenerator> = {
  [ruleBasedGenerator.id]: ruleBasedGenerator,
};

export function getGenerator(id: string = ruleBasedGenerator.id): PlanGenerator {
  return generators[id] ?? ruleBasedGenerator;
}

export * from "./types";
export {
  generatePlan,
  moveItem,
  replaceItem,
  replacementOptions,
  adjustDuration,
  validatePlan,
  withStartMinutes,
  fitDurations,
  isEligible,
  matchesFocus,
  longestHardStreak,
} from "./generate-plan";
export { randomSeed } from "./random";
