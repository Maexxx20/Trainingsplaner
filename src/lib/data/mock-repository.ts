import "server-only";
import { cookies } from "next/headers";
import type { NewTraining, Repository } from "./repository";
import { createMockDb, type MockDb } from "./mock-seed";
import type { AttendanceStatus, SavedPlan, Viewer } from "../types";
import { isRegistrationOpen, toZoned } from "../time";

export const VIEWER_COOKIE = "demo_viewer";

// Der Mock-Speicher lebt im Prozess (globalThis), damit er Hot-Reloads im Dev-Modus übersteht.
// Ein Neustart des Servers setzt alle Daten auf die Seed-Daten zurück.
const g = globalThis as unknown as { __hockeyMockDb?: MockDb };

function db(): MockDb {
  if (!g.__hockeyMockDb) g.__hockeyMockDb = createMockDb();
  return g.__hockeyMockDb;
}

export function resetMockDb() {
  g.__hockeyMockDb = createMockDb();
}

const clone = <T>(v: T): T => structuredClone(v);

export class MockRepository implements Repository {
  readonly source = "mock" as const;

  async getViewer(): Promise<Viewer | null> {
    const d = db();
    const value = (await cookies()).get(VIEWER_COOKIE)?.value ?? "coach";
    if (value !== "coach") {
      const player = d.players.find((p) => p.id === value);
      if (player) {
        return {
          kind: "player",
          teamId: d.team.id,
          userId: `user-${player.id}`,
          name: `${player.firstName} ${player.lastName}`,
          player: clone(player),
        };
      }
    }
    return { kind: "coach", teamId: d.team.id, userId: d.coach.userId, name: d.coach.name };
  }

  async getTeam(teamId: string) {
    const d = db();
    return d.team.id === teamId ? clone(d.team) : null;
  }

  async listPlayers(teamId: string) {
    return clone(db().players.filter((p) => p.teamId === teamId));
  }

  async listTrainings(teamId: string, opts?: { from?: string }) {
    return clone(
      db()
        .trainings.filter((t) => t.teamId === teamId && (!opts?.from || t.date >= opts.from))
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime)),
    );
  }

  async getTraining(trainingId: string) {
    const t = db().trainings.find((x) => x.id === trainingId);
    return t ? clone(t) : null;
  }

  async createTraining(teamId: string, input: NewTraining) {
    const d = db();
    const training = { id: `t-${d.nextId++}`, teamId, ...input };
    d.trainings.push(training);
    return clone(training);
  }

  async listAttendance(trainingIds: string[]) {
    return clone(db().attendance.filter((a) => trainingIds.includes(a.trainingId)));
  }

  async setAttendance(trainingId: string, playerId: string, status: AttendanceStatus) {
    const d = db();
    const viewer = await this.getViewer();
    const training = d.trainings.find((t) => t.id === trainingId);
    if (!training || !viewer || viewer.teamId !== training.teamId) throw new Error("Training nicht gefunden.");
    // Gleiche Regeln wie die RLS-Policies in Supabase:
    if (viewer.kind === "player") {
      if (viewer.player.id !== playerId) throw new Error("Du kannst nur deine eigene Anmeldung ändern.");
      if (!isRegistrationOpen(training, new Date(), d.team.timezone)) {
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

  async listExercises() {
    return clone(db().exercises);
  }

  async getPlan(trainingId: string) {
    const p = db().plans.find((x) => x.trainingId === trainingId);
    return p ? clone(p) : null;
  }

  async savePlan(plan: Omit<SavedPlan, "updatedAt">) {
    const d = db();
    const viewer = await this.getViewer();
    if (viewer?.kind !== "coach") throw new Error("Nur der Trainer kann Pläne speichern.");
    d.plans = d.plans.filter((p) => p.trainingId !== plan.trainingId);
    d.plans.push({ ...clone(plan), updatedAt: new Date().toISOString() });
  }
}

export function mockToday(): string {
  return toZoned(new Date(), db().team.timezone).date;
}
