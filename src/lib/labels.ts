import type { ExerciseCategory, Focus, IceArea, PlayerRole } from "./types";
import { de } from "@/i18n/messages/de";

// Deutsche Beschriftungen kommen aus dem Wörterbuch (src/i18n/messages/de.ts).

export const FOCUS_LABELS: Record<Focus, string> = de.labels.focus;

export const FOCUS_OPTIONS: Focus[] = [
  "mixed",
  "passing",
  "buildup",
  "shooting",
  "special_teams",
  "skating",
  "goalie",
];

export const CATEGORY_LABELS: Record<ExerciseCategory, string> = de.labels.category;

export const CATEGORY_OPTIONS: ExerciseCategory[] = ["warmup", "main", "game", "cooldown"];

export const AREA_LABELS: Record<IceArea, string> = de.labels.area;

export const ROLE_LABELS: Record<PlayerRole, string> = de.labels.role;

export const INTENSITY_LABELS: Record<1 | 2 | 3, string> = de.labels.intensity;
