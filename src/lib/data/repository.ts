import type {
  Attendance,
  AttendanceStatus,
  Exercise,
  Focus,
  Player,
  SavedPlan,
  Team,
  Training,
  Viewer,
} from "../types";

export interface NewTraining {
  date: string;
  startTime: string;
  iceTimeMinutes: number;
  focus: Focus;
  location: string | null;
  notes: string | null;
}

/**
 * Datenschicht der App. Es gibt zwei Implementierungen:
 *  - MockRepository (im Speicher, mit Seed-Daten) fuer lokale Entwicklung ohne Zugangsdaten
 *  - SupabaseRepository (Postgres + Auth + RLS)
 * Umschaltbar ueber die Umgebungsvariable DATA_SOURCE.
 */
export interface Repository {
  readonly source: "mock" | "supabase";

  getViewer(): Promise<Viewer | null>;

  getTeam(teamId: string): Promise<Team | null>;
  listPlayers(teamId: string): Promise<Player[]>;

  listTrainings(teamId: string, opts?: { from?: string }): Promise<Training[]>;
  getTraining(trainingId: string): Promise<Training | null>;
  createTraining(teamId: string, input: NewTraining): Promise<Training>;

  listAttendance(trainingIds: string[]): Promise<Attendance[]>;
  setAttendance(trainingId: string, playerId: string, status: AttendanceStatus): Promise<void>;

  listExercises(): Promise<Exercise[]>;

  getPlan(trainingId: string): Promise<SavedPlan | null>;
  savePlan(plan: Omit<SavedPlan, "updatedAt">): Promise<void>;
}
