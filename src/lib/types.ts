// Gemeinsame Domain-Typen der App (unabhaengig von der Datenquelle)

export type Focus =
  | "passing"
  | "buildup"
  | "shooting"
  | "special_teams"
  | "skating"
  | "goalie"
  | "mixed";

export type ExerciseCategory = "warmup" | "main" | "game" | "cooldown";
export type IceArea = "full" | "half" | "third" | "zone";
export type Intensity = 1 | 2 | 3;

export interface Exercise {
  id: string;
  name: string;
  description: string;
  /** Fokus-Tags; "mixed" wird nicht als Tag verwendet */
  focus: Exclude<Focus, "mixed">[];
  category: ExerciseCategory;
  minPlayers: number;
  maxPlayers: number;
  /** Mindestens benoetigte Goalies (0, 1 oder 2) */
  goalies: 0 | 1 | 2;
  durationMin: number;
  durationMax: number;
  intensity: Intensity;
  area: IceArea;
  /** Optional: Übungen derselben Familie (z. B. Penalty-Varianten) kommen nicht im selben Plan vor */
  family?: string;
  /** Gesetzt bei eigenen Übungen eines Teams (Extra 3); globale Übungen haben keinen Wert */
  teamId?: string | null;
}

export type PlayerRole = "skater" | "goalie";

export interface Team {
  id: string;
  name: string;
  clubName: string;
  timezone: string;
  /** Kurzer Code, mit dem Spieler beitreten */
  inviteCode: string;
  /** Geheimer Teil des Kalender-Abo-Links (ICS) */
  calendarToken: string;
}

export interface Coach {
  teamId: string;
  userId: string;
  name: string;
  /** Hat das Team erstellt; darf andere Trainer entfernen */
  isOwner: boolean;
}

export interface CurrentUser {
  id: string;
  email: string | null;
  name: string | null;
}

export interface Player {
  id: string;
  teamId: string;
  firstName: string;
  lastName: string;
  role: PlayerRole;
  jerseyNumber: number | null;
}

export interface Training {
  id: string;
  teamId: string;
  /** YYYY-MM-DD (lokales Datum des Teams) */
  date: string;
  /** HH:MM (lokale Zeit des Teams) */
  startTime: string;
  iceTimeMinutes: number;
  focus: Focus;
  location: string | null;
  notes: string | null;
  /** Gesetzt, wenn das Training zu einer wiederkehrenden Serie gehört */
  seriesId: string | null;
}

export type AttendanceStatus = "yes" | "no";

export interface Attendance {
  trainingId: string;
  playerId: string;
  status: AttendanceStatus;
  updatedAt: string;
}

export interface SavedPlanItem {
  exerciseId: string;
  startMinute: number;
  durationMinutes: number;
}

export interface SavedPlan {
  trainingId: string;
  iceTimeMinutes: number;
  focus: Focus;
  fieldPlayers: number;
  goalies: number;
  seed: number | null;
  generator: string;
  updatedAt: string;
  items: SavedPlanItem[];
  /** Gesetzt, wenn der Plan per Link geteilt ist (nur lesen) */
  shareToken?: string | null;
}

/** Öffentlich geteilter Plan (nur lesen, ohne Personen) */
export interface SharedPlan {
  teamName: string;
  clubName: string | null;
  timezone: string;
  training: Pick<Training, "id" | "date" | "startTime" | "iceTimeMinutes" | "focus" | "location">;
  plan: { iceTimeMinutes: number; focus: Focus; fieldPlayers: number; goalies: number; updatedAt: string };
  items: { exercise: Pick<Exercise, "id" | "name" | "description" | "category" | "area" | "intensity">; startMinute: number; durationMinutes: number }[];
}

/** Termine fürs Kalender-Abo */
export interface CalendarFeed {
  teamName: string;
  clubName: string | null;
  timezone: string;
  trainings: Pick<Training, "id" | "date" | "startTime" | "iceTimeMinutes" | "focus" | "location">[];
}

/** Gespeicherter Plan als Vorlage (Extra 2) */
export interface PlanTemplate {
  id: string;
  teamId: string;
  name: string;
  focus: Focus;
  iceTimeMinutes: number;
  items: { exerciseId: string; durationMinutes: number }[];
  createdAt: string;
}

/** Wer die App gerade benutzt */
export type Viewer =
  | { kind: "coach"; teamId: string; name: string; userId: string; isOwner: boolean }
  | { kind: "player"; teamId: string; name: string; userId: string; player: Player };
