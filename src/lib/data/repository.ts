import type {
  Attendance,
  AttendanceStatus,
  Coach,
  CalendarFeed,
  CurrentUser,
  Exercise,
  Focus,
  Player,
  PlayerRole,
  PlanTemplate,
  SavedPlan,
  SharedPlan,
  Team,
  Training,
  Viewer,
} from "../types";
import type { ExerciseInput } from "../exercise-input";
import type { ImportPlayer } from "../csv-import";
import type { Subscription } from "../plans";

export interface NewTraining {
  date: string;
  startTime: string;
  iceTimeMinutes: number;
  focus: Focus;
  location: string | null;
  notes: string | null;
}

export interface PlayerPatch {
  firstName?: string;
  lastName?: string;
  role?: PlayerRole;
  jerseyNumber?: number | null;
}

/**
 * Datenschicht der App. Es gibt zwei Implementierungen:
 *  - MockRepository (im Speicher, mit Seed-Daten) für lokale Entwicklung ohne Zugangsdaten
 *  - SupabaseRepository (Postgres + Auth + RLS)
 * Umschaltbar über die Umgebungsvariable DATA_SOURCE.
 */
export interface Repository {
  readonly source: "mock" | "supabase";

  /** Angemeldete Person, auch wenn sie noch zu keinem Team gehört */
  getCurrentUser(): Promise<CurrentUser | null>;
  /** Angemeldete Person mit Rolle im Team (null = nicht angemeldet oder noch ohne Team) */
  getViewer(): Promise<Viewer | null>;

  // Teams und Onboarding
  getTeam(teamId: string): Promise<Team | null>;
  createTeam(input: { name: string; clubName: string; coachName: string }): Promise<Team>;
  previewTeam(inviteCode: string): Promise<Pick<Team, "id" | "name" | "clubName"> | null>;
  joinTeam(inviteCode: string, input: { firstName: string; lastName: string; role: PlayerRole }): Promise<void>;
  getCoachInviteCode(teamId: string): Promise<string | null>;
  joinTeamAsCoach(coachCode: string, displayName: string): Promise<void>;
  listCoaches(teamId: string): Promise<Coach[]>;
  removeCoach(teamId: string, userId: string): Promise<void>;

  // Spieler
  listPlayers(teamId: string): Promise<Player[]>;
  addPlayer(teamId: string, input: { firstName: string; lastName: string; role: PlayerRole; jerseyNumber: number | null }): Promise<void>;
  updatePlayer(playerId: string, patch: PlayerPatch): Promise<void>;
  /** Entfernt den Spieler aus dem Kader (inaktiv, Historie bleibt) */
  removePlayer(playerId: string): Promise<void>;
  /** CSV-Import (nur Trainer): legt Spieler ohne Konto an, E-Mail nur für Trainer sichtbar. Liefert Anzahl. */
  importPlayers(teamId: string, players: ImportPlayer[]): Promise<number>;

  // Trainings
  listTrainings(teamId: string, opts?: { from?: string; to?: string }): Promise<Training[]>;
  getTraining(trainingId: string): Promise<Training | null>;
  createTrainings(teamId: string, inputs: NewTraining[], seriesId?: string | null): Promise<Training[]>;
  /** Löscht ein Training; mit futureOfSeries auch alle späteren Termine derselben Serie */
  deleteTraining(trainingId: string, opts?: { futureOfSeries?: boolean }): Promise<number>;

  // Anmeldungen
  listAttendance(trainingIds: string[]): Promise<Attendance[]>;
  setAttendance(trainingId: string, playerId: string, status: AttendanceStatus): Promise<void>;

  // Übungen und Pläne
  listExercises(): Promise<Exercise[]>;
  getPlan(trainingId: string): Promise<SavedPlan | null>;
  savePlan(plan: Omit<SavedPlan, "updatedAt">): Promise<void>;

  // Eigene Übungen (Extra 3, nur Trainer)
  createExercise(teamId: string, input: ExerciseInput): Promise<Exercise>;
  /** Löscht eine eigene Übung; schlägt fehl, wenn sie in einem gespeicherten Plan steckt */
  deleteExercise(exerciseId: string): Promise<void>;

  // Konto (Phase 6)
  /** Alle eigenen Daten als JSON-fähiges Objekt (Auskunft/Datenherausgabe nach revDSG) */
  exportMyData(): Promise<unknown>;
  /** Löscht das eigene Konto mit allen eigenen Daten; eigene Teams gehen an Co-Trainer über oder werden gelöscht */
  deleteMyAccount(): Promise<{ deletedTeams: number; transferredTeams: number; deletedPlayerEntries: number }>;
  /** E-Mail-Erinnerungen: eigene Einstellung (null = kein Spielereintrag) */
  getMyReminderSetting(): Promise<boolean | null>;
  setMyReminders(enabled: boolean): Promise<void>;

  // Abo (Phase 5): Stand des Team-Besitzers, null = kein Eintrag (Standardstufe)
  getTeamSubscription(teamId: string): Promise<Subscription | null>;

  // Kalender-Abo und geteilte Pläne (Phase 4)
  /** Öffentlich: Termine zum geheimen Kalender-Link (ohne Login) */
  getCalendarFeed(token: string): Promise<CalendarFeed | null>;
  /** Neuer Kalender-Link, der alte wird ungültig (nur Trainer) */
  rotateCalendarToken(teamId: string): Promise<string>;
  /** Plan per Link teilen oder Freigabe aufheben (nur Trainer). Liefert den Token oder null. */
  setPlanShare(trainingId: string, enabled: boolean): Promise<string | null>;
  /** Öffentlich: geteilter Plan zum geheimen Link (ohne Login) */
  getSharedPlan(token: string): Promise<SharedPlan | null>;

  // Vorlagen (nur Trainer)
  listTemplates(teamId: string): Promise<PlanTemplate[]>;
  createTemplate(teamId: string, input: Omit<PlanTemplate, "id" | "teamId" | "createdAt">): Promise<PlanTemplate>;
  deleteTemplate(templateId: string): Promise<void>;
}
