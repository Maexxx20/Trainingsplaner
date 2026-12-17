import { generatePlan } from "./generate-plan";
import type { PlanGenerator } from "./types";

/** Der regelbasierte Standard-Generator */
export const ruleBasedGenerator: PlanGenerator = {
  id: "rule-based",
  label: "Regelbasiert",
  generate: async (input) => generatePlan(input),
};

/**
 * Alle verfügbaren Generatoren. Eine KI-Variante (z. B. "claude") würde hier ergänzt,
 * sobald sie umgesetzt ist. Siehe DECISIONS.md, Abschnitt "KI-Generator".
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
