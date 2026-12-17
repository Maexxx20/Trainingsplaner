import "server-only";
import { cookies } from "next/headers";
import type { NewTraining, PlayerPatch, Repository } from "./repository";
import type { ExerciseInput } from "../exercise-input";
import type { ImportPlayer } from "../csv-import";
import type { Subscription } from "../plans";
import { createMockDb, MOCK_COACH_USER, type MockDb, type MockPlayer } from "./mock-seed";
import type { AttendanceStatus, CalendarFeed, Exercise, SharedPlan, PlanTemplate, Player, PlayerRole, SavedPlan, Team, Viewer } from "../types";
import { addDays, isRegistrationOpen, toZoned } from "../time";
import { normalizeCode, randomCode } from "../codes";
import type { ReminderJob } from "../reminders";

export const VIEWER_COOKIE = "demo_viewer";
/** Cookie-Wert für "neue Person ohne Team" (Onboarding testen) */
export const NEWCOMER_PREFIX = "u-new-";

// Der globale Mock-Speicher (DATA_SOURCE=mock) lebt im Prozess (globalThis), damit er Hot-Reloads
// im Dev-Modus übersteht. Ein Neustart des Servers setzt alle Daten auf die Seed-Daten zurück.
// Demo-Sandboxen («Live ausprobieren») haben je einen eigenen Speicher, siehe demo-sandbox.ts.
const g = globalThis as unknown as { __hockeyMockDb?: MockDb };

function globalDb(): MockDb {
  if (!g.__hockeyMockDb) g.__hockeyMockDb = createMockDb();
  return g.__hockeyMockDb;
}

/** Erinnerungs-Empfänger aus dem globalen Mock-Speicher (gleiche Regeln wie reminder_jobs in SQL) */
export function mockReminderJobs(day: string, d: MockDb = globalDb()): ReminderJob[] {
  const jobs: ReminderJob[] = [];
  for (const t of d.trainings.filter((x) => x.date === day).sort((a, b) => a.startTime.localeCompare(b.startTime))) {
    const team = d.teams.find((x) => x.id === t.teamId);
    if (!team) continue;
    for (const p of d.players.filter((x) => x.teamId === t.teamId && x.active && x.remindersEnabled !== false)) {
      if (d.attendance.some((a) => a.trainingId === t.id && a.playerId === p.id)) continue;
      const email = (d.users.find((u) => u.id === p.userId)?.email ?? d.contacts[p.id] ?? null)?.toLowerCase();
      if (!email) continue;
      jobs.push({ trainingId: t.id, teamName: team.name, date: t.date, startTime: t.startTime, location: t.location, focus: t.focus, playerId: p.id, firstName: p.firstName, email });
    }
  }
  return jobs;
}

export function resetMockDb() {
  g.__hockeyMockDb = createMockDb();
}

const clone = <T>(v: T): T => structuredClone(v);

/** 32 Hex-Zeichen, wie in der Datenbank (gen_random_uuid ohne Bindestriche) */
function secretToken(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

function publicPlayer(p: MockPlayer): Player {
  return {
    id: p.id,
    teamId: p.teamId,
    firstName: p.firstName,
    lastName: p.lastName,
    role: p.role,
    jerseyNumber: p.jerseyNumber,
  };
}

/** Alle Demo-Personen, zwischen denen man oben rechts wechseln kann */
export function mockPeople(d: MockDb): { userId: string; label: string }[] {
  const people: { userId: string; label: string }[] = [];
  for (const c of d.coaches) {
    const team = d.teams.find((t) => t.id === c.teamId);
    people.push({ userId: c.userId, label: `${c.name} (Trainer${d.teams.length > 1 ? `, ${team?.name}` : ""})` });
  }
  for (const p of d.players) {
    if (!p.userId || !p.active || people.some((x) => x.userId === p.userId)) continue;
    people.push({ userId: p.userId, label: `${p.firstName} ${p.lastName} (${p.role === "goalie" ? "Goalie" : "Feldspieler"})` });
  }
  return people;
}

export class MockRepository implements Repository {
  readonly source = "mock" as const;

  /**
   * @param getDb  Speicher dieser Instanz (Standard: globaler Mock-Speicher)
   * @param sandboxId  gesetzt, wenn es eine Demo-Sandbox ist (KI aus, Hinweisbanner)
   */
  constructor(
    private readonly getDb: () => MockDb = globalDb,
    readonly sandboxId: string | null = null,
  ) {}

  private db(): MockDb {
    return this.getDb();
  }

  /** Personen für die Rollenwahl oben rechts */
  people() {
    return mockPeople(this.db());
  }

  private async userId(): Promise<string> {
    const value = (await cookies()).get(VIEWER_COOKIE)?.value;
    if (!value) return MOCK_COACH_USER;
    const d = this.db();
    const known =
      value.startsWith(NEWCOMER_PREFIX) ||
      d.users.some((u) => u.id === value) ||
      d.players.some((p) => p.userId === value);
    return known ? value : MOCK_COACH_USER;
  }

  private ensureUser(id: string, name?: string) {
    const d = this.db();
    if (!d.users.some((u) => u.id === id)) d.users.push({ id, email: null, name: name ?? null });
  }

  private async requireCoach(teamId: string) {
    const v = await this.getViewer();
    if (v?.kind !== "coach" || v.teamId !== teamId) throw new Error("Nur Trainer dieses Teams dürfen das.");
    return v;
  }

  async getCurrentUser() {
    const id = await this.userId();
    const u = this.db().users.find((x) => x.id === id);
    return u ? clone(u) : { id, email: null, name: null };
  }

  async getViewer(): Promise<Viewer | null> {
    const d = this.db();
    const id = await this.userId();
    const coach = d.coaches.find((c) => c.userId === id);
    if (coach) {
      return { kind: "coach", teamId: coach.teamId, userId: id, name: coach.name, isOwner: coach.isOwner };
    }
    const player = d.players.find((p) => p.userId === id && p.active);
    if (player) {
      return {
        kind: "player",
        teamId: player.teamId,
        userId: id,
        name: `${player.firstName} ${player.lastName}`,
        player: publicPlayer(player),
      };
    }
    return null;
  }

  // ------------------------------------------------------------------ Teams

  async getTeam(teamId: string) {
    const t = this.db().teams.find((x) => x.id === teamId);
    return t ? clone(t) : null;
  }

  async createTeam(input: { name: string; clubName: string; coachName: string }): Promise<Team> {
    const d = this.db();
    const userId = await this.userId();
    if (await this.getViewer()) throw new Error("Du gehörst bereits zu einem Team.");
    const team: Team = {
      id: `team-${d.nextId++}`,
      name: input.name.trim(),
      clubName: input.clubName.trim(),
      timezone: "Europe/Zurich",
      inviteCode: randomCode(6),
      calendarToken: secretToken(),
    };
    d.teams.push(team);
    d.coachCodes[team.id] = randomCode(12);
    const name = input.coachName.trim() || "Trainer";
    d.coaches.push({ teamId: team.id, userId, name, isOwner: true });
    this.ensureUser(userId, name);
    return clone(team);
  }

  async previewTeam(inviteCode: string) {
    const t = this.db().teams.find((x) => x.inviteCode === normalizeCode(inviteCode));
    return t ? { id: t.id, name: t.name, clubName: t.clubName } : null;
  }

  async joinTeam(inviteCode: string, input: { firstName: string; lastName: string; role: PlayerRole }) {
    const d = this.db();
    const userId = await this.userId();
    const team = d.teams.find((x) => x.inviteCode === normalizeCode(inviteCode));
    if (!team) throw new Error("Diesen Teamcode gibt es nicht.");
    if (!input.firstName.trim()) throw new Error("Bitte den Vornamen angeben.");
    const key = (f: string, l: string) => `${f.trim().toLowerCase()}|${l.trim().toLowerCase()}`;
    // Importierter Spieler ohne Konto mit gleichem Namen wird übernommen (kein Duplikat)
    const sameName = d.players.filter(
      (p) => p.teamId === team.id && !p.userId && p.active && key(p.firstName, p.lastName) === key(input.firstName, input.lastName),
    );
    const existing =
      d.players.find((p) => p.teamId === team.id && p.userId === userId) ?? (sameName.length === 1 ? sameName[0] : undefined);
    if (existing) {
      existing.userId = userId;
      Object.assign(existing, {
        active: true,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        role: input.role,
      });
    } else {
      d.players.push({
        id: `p-${d.nextId++}`,
        teamId: team.id,
        userId,
        active: true,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        role: input.role,
        jerseyNumber: null,
      });
    }
    this.ensureUser(userId, `${input.firstName} ${input.lastName}`.trim());
  }

  async getCoachInviteCode(teamId: string) {
    const v = await this.getViewer();
    if (v?.kind !== "coach" || v.teamId !== teamId) return null;
    return this.db().coachCodes[teamId] ?? null;
  }

  async joinTeamAsCoach(coachCode: string, displayName: string) {
    const d = this.db();
    const userId = await this.userId();
    const teamId = Object.entries(d.coachCodes).find(([, c]) => c === normalizeCode(coachCode))?.[0];
    if (!teamId) throw new Error("Diesen Trainer-Code gibt es nicht.");
    const name = displayName.trim() || "Trainer";
    const existing = d.coaches.find((c) => c.teamId === teamId && c.userId === userId);
    if (existing) existing.name = name;
    else d.coaches.push({ teamId, userId, name, isOwner: false });
    this.ensureUser(userId, name);
  }

  async listCoaches(teamId: string) {
    return clone(this.db().coaches.filter((c) => c.teamId === teamId));
  }

  async removeCoach(teamId: string, userId: string) {
    const v = await this.requireCoach(teamId);
    if (!v.isOwner) throw new Error("Nur wer das Team erstellt hat, kann Trainer entfernen.");
    if (userId === v.userId) throw new Error("Du kannst dich nicht selbst entfernen.");
    const d = this.db();
    d.coaches = d.coaches.filter((c) => !(c.teamId === teamId && c.userId === userId));
  }

  // ------------------------------------------------------------------ Spieler

  async listPlayers(teamId: string) {
    return this.db()
      .players.filter((p) => p.teamId === teamId && p.active)
      .map(publicPlayer);
  }

  async addPlayer(
    teamId: string,
    input: { firstName: string; lastName: string; role: PlayerRole; jerseyNumber: number | null },
  ) {
    await this.requireCoach(teamId);
    const d = this.db();
    d.players.push({ id: `p-${d.nextId++}`, teamId, userId: null, active: true, ...input });
  }

  async updatePlayer(playerId: string, patch: PlayerPatch) {
    const p = this.db().players.find((x) => x.id === playerId);
    if (!p) throw new Error("Spieler nicht gefunden.");
    await this.requireCoach(p.teamId);
    Object.assign(p, patch);
  }

  async removePlayer(playerId: string) {
    const p = this.db().players.find((x) => x.id === playerId);
    if (!p) throw new Error("Spieler nicht gefunden.");
    await this.requireCoach(p.teamId);
    p.active = false;
  }

  async importPlayers(teamId: string, players: ImportPlayer[]) {
    await this.requireCoach(teamId);
    const d = this.db();
    for (const p of players) {
      const id = `p-${d.nextId++}`;
      d.players.push({ id, teamId, userId: null, active: true, firstName: p.firstName, lastName: p.lastName, role: p.role, jerseyNumber: p.jerseyNumber });
      if (p.email) d.contacts[id] = p.email;
    }
    return players.length;
  }

  async exportMyData() {
    const d = this.db();
    const userId = await this.userId();
    const user = d.users.find((u) => u.id === userId) ?? { id: userId, email: null, name: null };
    const asPlayer = d.players
      .filter((p) => p.userId === userId)
      .map((p) => ({
        team: d.teams.find((t) => t.id === p.teamId)?.name,
        first_name: p.firstName,
        last_name: p.lastName,
        role: p.role,
        jersey_number: p.jerseyNumber,
        active: p.active,
        attendance: d.attendance
          .filter((a) => a.playerId === p.id)
          .map((a) => ({ training_date: d.trainings.find((t) => t.id === a.trainingId)?.date, status: a.status })),
      }));
    const asCoach = d.coaches
      .filter((c) => c.userId === userId)
      .map((c) => {
        const team = d.teams.find((t) => t.id === c.teamId);
        return {
          team: { name: team?.name, club: team?.clubName, timezone: team?.timezone },
          display_name: c.name,
          is_owner: c.isOwner,
          players: d.players
            .filter((p) => p.teamId === c.teamId)
            .map((p) => ({ first_name: p.firstName, last_name: p.lastName, role: p.role, jersey_number: p.jerseyNumber, active: p.active, email: d.contacts[p.id] ?? null })),
          trainings: d.trainings
            .filter((t) => t.teamId === c.teamId)
            .map((t) => ({
              date: t.date,
              start_time: t.startTime,
              ice_time_minutes: t.iceTimeMinutes,
              focus: t.focus,
              location: t.location,
              attendance: d.attendance
                .filter((a) => a.trainingId === t.id)
                .map((a) => {
                  const p = d.players.find((x) => x.id === a.playerId);
                  return { player: p ? `${p.firstName} ${p.lastName}` : null, status: a.status };
                }),
              plan: d.plans.find((p) => p.trainingId === t.id)?.items ?? null,
            })),
          templates: d.templates.filter((t) => t.teamId === c.teamId).map((t) => ({ name: t.name, focus: t.focus, items: t.items })),
          own_exercises: d.exercises.filter((e) => e.teamId === c.teamId).map((e) => ({ name: e.name, description: e.description })),
        };
      });
    return {
      exported_at: new Date().toISOString(),
      hinweis: "Alle Daten, die Eistraining zu deinem Konto gespeichert hat (Art. 25 und 28 revDSG). Demo-Daten.",
      account: { id: user.id, email: user.email, name: user.name },
      subscription: d.subscriptions[userId] ?? null,
      as_player: asPlayer,
      as_coach: asCoach,
    };
  }

  async getMyReminderSetting(): Promise<boolean | null> {
    const userId = await this.userId();
    const mine = this.db().players.filter((p) => p.userId === userId);
    return mine.length ? mine.every((p) => p.remindersEnabled !== false) : null;
  }

  async setMyReminders(enabled: boolean) {
    const userId = await this.userId();
    for (const p of this.db().players) if (p.userId === userId) p.remindersEnabled = enabled;
  }

  async deleteMyAccount() {
    const d = this.db();
    const userId = await this.userId();
    let deletedTeams = 0;
    let transferredTeams = 0;
    for (const own of d.coaches.filter((c) => c.userId === userId && c.isOwner)) {
      const next = d.coaches.find((c) => c.teamId === own.teamId && c.userId !== userId);
      if (next) {
        next.isOwner = true;
        transferredTeams++;
      } else {
        const trainingIds = new Set(d.trainings.filter((t) => t.teamId === own.teamId).map((t) => t.id));
        const playerIds = new Set(d.players.filter((p) => p.teamId === own.teamId).map((p) => p.id));
        d.teams = d.teams.filter((t) => t.id !== own.teamId);
        d.trainings = d.trainings.filter((t) => !trainingIds.has(t.id));
        d.attendance = d.attendance.filter((a) => !trainingIds.has(a.trainingId) && !playerIds.has(a.playerId));
        d.plans = d.plans.filter((p) => !trainingIds.has(p.trainingId));
        d.players = d.players.filter((p) => !playerIds.has(p.id));
        d.templates = d.templates.filter((t) => t.teamId !== own.teamId);
        d.exercises = d.exercises.filter((e) => e.teamId !== own.teamId);
        d.coaches = d.coaches.filter((c) => c.teamId !== own.teamId);
        deletedTeams++;
      }
    }
    d.coaches = d.coaches.filter((c) => c.userId !== userId);
    const mine = new Set(d.players.filter((p) => p.userId === userId).map((p) => p.id));
    d.players = d.players.filter((p) => !mine.has(p.id));
    d.attendance = d.attendance.filter((a) => !mine.has(a.playerId));
    for (const id of mine) delete d.contacts[id];
    d.users = d.users.filter((u) => u.id !== userId);
    delete d.subscriptions[userId];
    return { deletedTeams, transferredTeams, deletedPlayerEntries: mine.size };
  }

  async getTeamSubscription(teamId: string): Promise<Subscription | null> {
    const d = this.db();
    const viewer = await this.getViewer();
    if (viewer?.teamId !== teamId) return null;
    const owner = d.coaches.find((c) => c.teamId === teamId && c.isOwner);
    return owner && d.subscriptions[owner.userId] ? clone(d.subscriptions[owner.userId]) : null;
  }

  // ------------------------------------------------------------------ Kalender und geteilte Pläne

  async getCalendarFeed(token: string): Promise<CalendarFeed | null> {
    if (token.length < 24) return null;
    const d = this.db();
    const team = d.teams.find((t) => t.calendarToken === token);
    if (!team) return null;
    const today = toZoned(new Date(), team.timezone).date;
    const from = addDays(today, -60);
    const to = addDays(today, 400);
    return {
      teamName: team.name,
      clubName: team.clubName || null,
      timezone: team.timezone,
      trainings: d.trainings
        .filter((t) => t.teamId === team.id && t.date >= from && t.date <= to)
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
        .map(({ id, date, startTime, iceTimeMinutes, focus, location }) => ({ id, date, startTime, iceTimeMinutes, focus, location })),
    };
  }

  async rotateCalendarToken(teamId: string) {
    await this.requireCoach(teamId);
    const team = this.db().teams.find((t) => t.id === teamId);
    if (!team) throw new Error("Team nicht gefunden.");
    team.calendarToken = secretToken();
    return team.calendarToken;
  }

  async setPlanShare(trainingId: string, enabled: boolean) {
    const d = this.db();
    const t = d.trainings.find((x) => x.id === trainingId);
    if (!t) throw new Error("Training nicht gefunden.");
    await this.requireCoach(t.teamId);
    const plan = d.plans.find((p) => p.trainingId === trainingId);
    if (!enabled) {
      if (plan) plan.shareToken = null;
      return null;
    }
    if (!plan) throw new Error("Bitte den Plan zuerst speichern.");
    plan.shareToken ??= secretToken();
    return plan.shareToken;
  }

  async getSharedPlan(token: string): Promise<SharedPlan | null> {
    if (token.length < 24) return null;
    const d = this.db();
    const plan = d.plans.find((p) => p.shareToken === token);
    const training = plan && d.trainings.find((t) => t.id === plan.trainingId);
    const team = training && d.teams.find((t) => t.id === training.teamId);
    if (!plan || !training || !team) return null;
    return {
      teamName: team.name,
      clubName: team.clubName || null,
      timezone: team.timezone,
      training: { id: training.id, date: training.date, startTime: training.startTime, iceTimeMinutes: training.iceTimeMinutes, focus: training.focus, location: training.location },
      plan: { iceTimeMinutes: plan.iceTimeMinutes, focus: plan.focus, fieldPlayers: plan.fieldPlayers, goalies: plan.goalies, updatedAt: plan.updatedAt },
      items: plan.items.flatMap((it) => {
        const e = d.exercises.find((x) => x.id === it.exerciseId);
        return e
          ? [{ exercise: { id: e.id, name: e.name, description: e.description, category: e.category, area: e.area, intensity: e.intensity }, startMinute: it.startMinute, durationMinutes: it.durationMinutes }]
          : [];
      }),
    };
  }

  // ------------------------------------------------------------------ Trainings

  async listTrainings(teamId: string, opts?: { from?: string; to?: string }) {
    return clone(
      this.db()
        .trainings.filter(
          (t) =>
            t.teamId === teamId && (!opts?.from || t.date >= opts.from) && (!opts?.to || t.date <= opts.to),
        )
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime)),
    );
  }

  async getTraining(trainingId: string) {
    const t = this.db().trainings.find((x) => x.id === trainingId);
    return t ? clone(t) : null;
  }

  async createTrainings(teamId: string, inputs: NewTraining[], seriesId: string | null = null) {
    await this.requireCoach(teamId);
    const d = this.db();
    const created = inputs.map((input) => ({ id: `t-${d.nextId++}`, teamId, seriesId, ...input }));
    d.trainings.push(...created);
    return clone(created);
  }

  async deleteTraining(trainingId: string, opts?: { futureOfSeries?: boolean }) {
    const d = this.db();
    const t = d.trainings.find((x) => x.id === trainingId);
    if (!t) throw new Error("Training nicht gefunden.");
    await this.requireCoach(t.teamId);
    const remove = d.trainings.filter(
      (x) =>
        x.id === trainingId ||
        (opts?.futureOfSeries && t.seriesId && x.seriesId === t.seriesId && x.date >= t.date),
    );
    const ids = new Set(remove.map((x) => x.id));
    d.trainings = d.trainings.filter((x) => !ids.has(x.id));
    d.attendance = d.attendance.filter((a) => !ids.has(a.trainingId));
    d.plans = d.plans.filter((p) => !ids.has(p.trainingId));
    return ids.size;
  }

  // ------------------------------------------------------------------ Anmeldungen

  async listAttendance(trainingIds: string[]) {
    return clone(this.db().attendance.filter((a) => trainingIds.includes(a.trainingId)));
  }

  async setAttendance(trainingId: string, playerId: string, status: AttendanceStatus) {
    const d = this.db();
    const viewer = await this.getViewer();
    const training = d.trainings.find((t) => t.id === trainingId);
    if (!training || !viewer || viewer.teamId !== training.teamId) throw new Error("Training nicht gefunden.");
    const team = d.teams.find((t) => t.id === training.teamId)!;
    // Gleiche Regeln wie die RLS-Policies in Supabase:
    if (viewer.kind === "player") {
      if (viewer.player.id !== playerId) throw new Error("Du kannst nur deine eigene Anmeldung ändern.");
      if (!isRegistrationOpen(training, new Date(), team.timezone)) {
        throw new Error("Der Anmeldeschluss ist vorbei.");
      }
    }
    const existing = d.attendance.find((a) => a.trainingId === trainingId && a.playerId === playerId);
    const updatedAt = new Date().toISOString();
    if (existing) {
      existing.status = status;
      existing.updatedAt = updatedAt;
    } else {
      d.attendance.push({ trainingId, playerId, status, updatedAt });
    }
  }

  // ------------------------------------------------------------------ Übungen und Pläne

  async listExercises() {
    // Globale Übungen plus die eigenen des Teams (wie RLS in Supabase)
    const teamId = (await this.getViewer())?.teamId;
    return clone(this.db().exercises.filter((e) => !e.teamId || e.teamId === teamId));
  }

  async createExercise(teamId: string, input: ExerciseInput) {
    await this.requireCoach(teamId);
    const d = this.db();
    const exercise: Exercise = { ...clone(input), id: `team-${randomCode(8).toLowerCase()}`, teamId };
    d.exercises.push(exercise);
    return clone(exercise);
  }

  async deleteExercise(exerciseId: string) {
    const d = this.db();
    const e = d.exercises.find((x) => x.id === exerciseId);
    if (!e?.teamId) throw new Error("Nur eigene Übungen deines Teams können gelöscht werden.");
    await this.requireCoach(e.teamId);
    if (d.plans.some((p) => p.items.some((i) => i.exerciseId === exerciseId))) {
      throw new Error("Diese Übung steckt in einem gespeicherten Plan und kann nicht gelöscht werden.");
    }
    d.exercises = d.exercises.filter((x) => x.id !== exerciseId);
  }

  async getPlan(trainingId: string) {
    const p = this.db().plans.find((x) => x.trainingId === trainingId);
    return p ? clone(p) : null;
  }

  async savePlan(plan: Omit<SavedPlan, "updatedAt">) {
    const d = this.db();
    const t = d.trainings.find((x) => x.id === plan.trainingId);
    if (!t) throw new Error("Training nicht gefunden.");
    await this.requireCoach(t.teamId);
    const shareToken = d.plans.find((p) => p.trainingId === plan.trainingId)?.shareToken ?? null;
    d.plans = d.plans.filter((p) => p.trainingId !== plan.trainingId);
    d.plans.push({ ...clone(plan), shareToken, updatedAt: new Date().toISOString() });
  }

  async listTemplates(teamId: string) {
    await this.requireCoach(teamId);
    return clone(
      this.db()
        .templates.filter((t) => t.teamId === teamId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  }

  async createTemplate(teamId: string, input: Omit<PlanTemplate, "id" | "teamId" | "createdAt">) {
    await this.requireCoach(teamId);
    const d = this.db();
    const template: PlanTemplate = {
      ...clone(input),
      id: `tpl-${d.nextId++}`,
      teamId,
      createdAt: new Date().toISOString(),
    };
    d.templates.push(template);
    return clone(template);
  }

  async deleteTemplate(templateId: string) {
    const d = this.db();
    const t = d.templates.find((x) => x.id === templateId);
    if (!t) return;
    await this.requireCoach(t.teamId);
    d.templates = d.templates.filter((x) => x.id !== templateId);
  }
}

export function mockToday(): string {
  return toZoned(new Date(), "Europe/Zurich").date;
}
