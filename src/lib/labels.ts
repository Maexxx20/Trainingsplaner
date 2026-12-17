import type { ExerciseCategory, Focus, IceArea, PlayerRole } from "./types";

export const FOCUS_LABELS: Record<Focus, string> = {
  passing: "Passspiel",
  buildup: "Spielaufbau",
  shooting: "Abschluss",
  special_teams: "Powerplay/Boxplay",
  skating: "Skating",
  goalie: "Goalie-lastig",
  mixed: "Gemischt",
};

export const FOCUS_OPTIONS: Focus[] = [
  "mixed",
  "passing",
  "buildup",
  "shooting",
  "special_teams",
  "skating",
  "goalie",
];

export const CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  warmup: "Aufwärmen",
  main: "Hauptteil",
  game: "Spielform",
  cooldown: "Abschluss/Cooldown",
};

export const CATEGORY_OPTIONS: ExerciseCategory[] = ["warmup", "main", "game", "cooldown"];

export const AREA_LABELS: Record<IceArea, string> = {
  full: "Ganzes Feld",
  half: "Halbes Feld",
  third: "Drittel",
  zone: "Zone",
};

export const ROLE_LABELS: Record<PlayerRole, string> = {
  skater: "Feldspieler",
  goalie: "Goalie",
};

export const INTENSITY_LABELS: Record<1 | 2 | 3, string> = {
  1: "locker",
  2: "mittel",
  3: "hoch",
};
