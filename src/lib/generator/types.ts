import type { Exercise, Focus } from "../types";

export interface GeneratorInput {
  fieldPlayers: number;
  goalies: number;
  iceTimeMinutes: number;
  focus: Focus;
  exercises: Exercise[];
  /** Gleicher Seed + gleiche Eingaben = gleicher Plan. Ohne Seed wird zufällig einer gewählt. */
  seed?: number;
  /** Freitext des Trainers (nur für die KI-Variante relevant), z. B. "Match am Wochenende, eher locker" */
  note?: string;
}

export interface PlanItem {
  exercise: Exercise;
  startMinute: number;
  durationMinutes: number;
}

export interface GeneratedPlan {
  items: PlanItem[];
  totalMinutes: number;
  seed: number;
  focus: Focus;
  /** Fokus, der tatsächlich verwendet wurde (z. B. "mixed", wenn "goalie" ohne Goalies verlangt war) */
  effectiveFocus: Focus;
  fieldPlayers: number;
  goalies: number;
  /** Hinweise, die den Plan nicht verhindern, aber den Trainer interessieren */
  warnings: string[];
  /** Welcher Generator den Plan tatsächlich erstellt hat ("rule-based" oder "claude") */
  generator?: string;
  /** Kurze Begründung der KI (nur bei generator = "claude") */
  summary?: string;
  /** Gesetzt, wenn die KI-Variante auf den regelbasierten Generator zurückgefallen ist */
  fallbackReason?: string;
}

export type GeneratorErrorCode =
  | "invalid_input"
  | "no_warmup"
  | "no_main"
  | "no_final"
  | "too_short"
  | "too_long";

export type GeneratorResult =
  | { ok: true; plan: GeneratedPlan }
  | { ok: false; code: GeneratorErrorCode; error: string };

/**
 * Schnittstelle für Plan-Generatoren. Heute gibt es den regelbasierten Generator.
 * Eine KI-Variante (z. B. über die Claude API) kann dieselbe Schnittstelle implementieren,
 * siehe DECISIONS.md.
 */
export interface PlanGenerator {
  readonly id: string;
  readonly label: string;
  generate(input: GeneratorInput): Promise<GeneratorResult>;
}
