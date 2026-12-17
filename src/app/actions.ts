"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getRepository, dataSource } from "@/lib/data";
import { VIEWER_COOKIE, resetMockDb } from "@/lib/data/mock-repository";
import { FOCUS_OPTIONS } from "@/lib/labels";
import type { AttendanceStatus, Focus, SavedPlanItem } from "@/lib/types";

export type ActionResult = { ok: true } | { ok: false, error: string };

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "Unbekannter Fehler.";
}

/** Demo-Modus: Rolle wechseln (Trainer oder ein bestimmter Spieler) */
export async function setViewerAction(formData: FormData) {
  if (dataSource() !== "mock") return;
  const value = String(formData.get("viewer") ?? "coach");
  (await cookies()).set(VIEWER_COOKIE, value, { path: "/", sameSite: "lax", httpOnly: true });
  const target = String(formData.get("redirectTo") ?? "");
  if (target.startsWith("/")) redirect(target);
  refresh();
}

export async function resetDemoAction() {
  if (dataSource() !== "mock") return;
  resetMockDb();
  refresh();
}

export async function setAttendanceAction(
  trainingId: string,
  playerId: string,
  status: AttendanceStatus,
): Promise<ActionResult> {
  try {
    if (status !== "yes" && status !== "no") throw new Error("Ungültiger Status.");
    const repo = getRepository();
    const viewer = await repo.getViewer();
    if (!viewer) throw new Error("Bitte zuerst anmelden.");
    await repo.setAttendance(trainingId, playerId, status);
    refresh();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function createTrainingAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const repo = getRepository();
    const viewer = await repo.getViewer();
    if (viewer?.kind !== "coach") throw new Error("Nur der Trainer kann Trainings erfassen.");
    const date = String(formData.get("date") ?? "");
    const startTime = String(formData.get("startTime") ?? "");
    const iceTimeMinutes = Number(formData.get("iceTimeMinutes"));
    const focus = String(formData.get("focus") ?? "mixed") as Focus;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Bitte ein Datum wählen.");
    if (!/^\d{2}:\d{2}$/.test(startTime)) throw new Error("Bitte eine Startzeit wählen.");
    if (!Number.isFinite(iceTimeMinutes) || iceTimeMinutes < 15 || iceTimeMinutes > 180) {
      throw new Error("Die Eiszeit muss zwischen 15 und 180 Minuten liegen.");
    }
    if (!FOCUS_OPTIONS.includes(focus)) throw new Error("Ungültiger Fokus.");
    const location = String(formData.get("location") ?? "").trim() || null;
    await repo.createTraining(viewer.teamId, { date, startTime, iceTimeMinutes, focus, location, notes: null });
    refresh();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export interface SavePlanPayload {
  trainingId: string;
  iceTimeMinutes: number;
  focus: Focus;
  fieldPlayers: number;
  goalies: number;
  seed: number | null;
  generator: string;
  items: SavedPlanItem[];
}

export async function savePlanAction(payload: SavePlanPayload): Promise<ActionResult> {
  try {
    const repo = getRepository();
    const viewer = await repo.getViewer();
    if (viewer?.kind !== "coach") throw new Error("Nur der Trainer kann Pläne speichern.");
    const training = await repo.getTraining(payload.trainingId);
    if (!training || training.teamId !== viewer.teamId) throw new Error("Training nicht gefunden.");
    const total = payload.items.reduce((s, i) => s + i.durationMinutes, 0);
    if (payload.items.length === 0) throw new Error("Der Plan ist leer.");
    if (total !== payload.iceTimeMinutes) {
      throw new Error(`Die Übungen ergeben ${total} statt ${payload.iceTimeMinutes} Minuten.`);
    }
    const exercises = new Set((await repo.listExercises()).map((e) => e.id));
    if (payload.items.some((i) => !exercises.has(i.exerciseId))) throw new Error("Unbekannte Übung im Plan.");
    await repo.savePlan(payload);
    refresh();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function signInAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  if (dataSource() !== "supabase") return { ok: false, error: "Anmeldung ist nur mit Supabase nötig." };
  const { createSupabaseServerClient } = await import("@/lib/data/supabase-repository");
  const sb = await createSupabaseServerClient();
  const { error } = await sb.auth.signInWithPassword({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (error) return { ok: false, error: "Anmeldung fehlgeschlagen. E-Mail oder Passwort prüfen." };
  redirect("/");
}

export async function signOutAction() {
  if (dataSource() !== "supabase") return;
  const { createSupabaseServerClient } = await import("@/lib/data/supabase-repository");
  const sb = await createSupabaseServerClient();
  await sb.auth.signOut();
  redirect("/login");
}
