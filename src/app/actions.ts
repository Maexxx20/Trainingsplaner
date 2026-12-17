"use server";

import { requestSiteUrl } from "@/lib/site-url";
import { cookies } from "next/headers";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentSandboxId, getRepository, dataSource } from "@/lib/data";
import { DEMO_COOKIE, DEMO_COOKIE_OPTIONS, resetSandbox } from "@/lib/data/demo-sandbox";
import { MOCK_COACH_USER } from "@/lib/data/mock-seed";
import { NEWCOMER_PREFIX, VIEWER_COOKIE, resetMockDb } from "@/lib/data/mock-repository";
import { FOCUS_OPTIONS } from "@/lib/labels";
import { weeklyDates } from "@/lib/series";
import { randomCode } from "@/lib/codes";
import { parseExerciseForm } from "@/lib/exercise-input";
import { parsePlayerCsv } from "@/lib/csv-import";
import { teamPlan } from "@/lib/entitlements";
import { PLANS, canAddTemplate, proRequiredMessage, type Feature } from "@/lib/plans";
import type { AttendanceStatus, Focus, PlanTemplate, PlayerRole, SavedPlanItem } from "@/lib/types";

export type ActionResult = { ok: true } | { ok: false, error: string };

/**
 * Nach Änderungen: aktuelle Seite neu laden und vorab geladene Seiten im Browser-Cache verwerfen,
 * damit z. B. die Trainingsliste nach dem Löschen sofort stimmt.
 */
function invalidate() {
  revalidatePath("/", "layout");
  refresh();
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "Unbekannter Fehler.";
}

/** Demo-Modus: Rolle wechseln (Trainer oder ein bestimmter Spieler) */
export async function setViewerAction(formData: FormData) {
  if ((await getRepository()).source !== "mock") return;
  let value = String(formData.get("viewer") ?? "");
  if (value === "new") value = `${NEWCOMER_PREFIX}${randomCode(6).toLowerCase()}`;
  (await cookies()).set(VIEWER_COOKIE, value, DEMO_COOKIE_OPTIONS);
  const target = String(formData.get("redirectTo") ?? "");
  invalidate();
  if (target.startsWith("/")) redirect(target);
}

export async function resetSandboxAction() {
  const id = await currentSandboxId();
  if (!id) return;
  resetSandbox(id);
  (await cookies()).set(VIEWER_COOKIE, MOCK_COACH_USER, DEMO_COOKIE_OPTIONS);
  invalidate();
  redirect("/trainer");
}

export async function endDemoAction() {
  const jar = await cookies();
  const id = await currentSandboxId();
  if (id) resetSandbox(id);
  jar.delete(DEMO_COOKIE);
  if (dataSource() !== "mock") jar.delete(VIEWER_COOKIE);
  invalidate();
  redirect("/");
}

export async function resetDemoAction() {
  if (dataSource() !== "mock") return;
  resetMockDb();
  invalidate();
}

export async function setAttendanceAction(
  trainingId: string,
  playerId: string,
  status: AttendanceStatus,
): Promise<ActionResult> {
  try {
    if (status !== "yes" && status !== "no") throw new Error("Ungültiger Status.");
    const repo = await getRepository();
    const viewer = await repo.getViewer();
    if (!viewer) throw new Error("Bitte zuerst anmelden.");
    await repo.setAttendance(trainingId, playerId, status);
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function createTrainingAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult & { created?: number }> {
  try {
    const repo = await getRepository();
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
    const base = { startTime, iceTimeMinutes, focus, location, notes: null };

    if (formData.get("repeat") === "weekly") {
      const until = String(formData.get("until") ?? "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) throw new Error("Bitte ein Enddatum für die Serie wählen.");
      const dates = weeklyDates(date, until);
      if (dates.length === 0) throw new Error("Das Enddatum liegt vor dem ersten Termin.");
      await repo.createTrainings(
        viewer.teamId,
        dates.map((d) => ({ ...base, date: d })),
        crypto.randomUUID(),
      );
      invalidate();
      return { ok: true, created: dates.length };
    }
    await repo.createTrainings(viewer.teamId, [{ ...base, date }]);
    invalidate();
    return { ok: true, created: 1 };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function deleteTrainingAction(trainingId: string, futureOfSeries: boolean): Promise<ActionResult> {
  try {
    const repo = await getRepository();
    const viewer = await repo.getViewer();
    if (viewer?.kind !== "coach") throw new Error("Nur der Trainer kann Trainings löschen.");
    await repo.deleteTraining(trainingId, { futureOfSeries });
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

// ---------------------------------------------------------------- Onboarding

export async function createTeamAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const repo = await getRepository();
    if (!(await repo.getCurrentUser())) throw new Error("Bitte zuerst anmelden.");
    if (await repo.getViewer()) throw new Error("Du gehörst bereits zu einem Team.");
    const name = String(formData.get("teamName") ?? "").trim();
    if (!name) throw new Error("Bitte einen Teamnamen angeben.");
    await repo.createTeam({
      name,
      clubName: String(formData.get("clubName") ?? ""),
      coachName: String(formData.get("coachName") ?? ""),
    });
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
  invalidate();
  redirect("/trainer/team?neu=1");
}

export async function joinTeamAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const repo = await getRepository();
    if (!(await repo.getCurrentUser())) throw new Error("Bitte zuerst anmelden.");
    const role = String(formData.get("role") ?? "skater") as PlayerRole;
    if (role !== "skater" && role !== "goalie") throw new Error("Bitte Feldspieler oder Goalie wählen.");
    const firstName = String(formData.get("firstName") ?? "").trim();
    if (!firstName) throw new Error("Bitte deinen Vornamen angeben.");
    const viewer = await repo.getViewer();
    if (viewer?.kind === "coach") throw new Error("Du bist bereits Trainer eines Teams.");
    await repo.joinTeam(String(formData.get("code") ?? ""), {
      firstName,
      lastName: String(formData.get("lastName") ?? "").trim(),
      role,
    });
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
  invalidate();
  redirect("/trainings?willkommen=1");
}

export async function joinAsCoachAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const repo = await getRepository();
    if (!(await repo.getCurrentUser())) throw new Error("Bitte zuerst anmelden.");
    await repo.joinTeamAsCoach(String(formData.get("code") ?? ""), String(formData.get("displayName") ?? ""));
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
  invalidate();
  redirect("/trainer");
}

async function requireCoach() {
  const repo = await getRepository();
  const viewer = await repo.getViewer();
  if (viewer?.kind !== "coach") throw new Error("Nur Trainer dürfen das.");
  return { repo, viewer };
}

export async function addPlayerAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const { repo, viewer } = await requireCoach();
    const firstName = String(formData.get("firstName") ?? "").trim();
    if (!firstName) throw new Error("Bitte einen Vornamen angeben.");
    const jersey = String(formData.get("jerseyNumber") ?? "").trim();
    await repo.addPlayer(viewer.teamId, {
      firstName,
      lastName: String(formData.get("lastName") ?? "").trim(),
      role: formData.get("role") === "goalie" ? "goalie" : "skater",
      jerseyNumber: jersey ? Math.max(0, Math.min(99, Number(jersey))) : null,
    });
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

/** CSV-Import: prüft die Datei auf dem Server erneut und legt nur gültige Zeilen an. */
export async function importPlayersAction(csv: string): Promise<ActionResult & { imported?: number; skipped?: number }> {
  try {
    if (typeof csv !== "string") throw new Error("Ungültige Datei.");
    const { repo, viewer } = await requireCoach();
    const existing = await repo.listPlayers(viewer.teamId);
    const result = parsePlayerCsv(csv, existing);
    if (result.fileError) throw new Error(result.fileError);
    const valid = result.rows.flatMap((r) => (r.player ? [r.player] : []));
    if (!valid.length) throw new Error("Keine gültigen Zeilen zum Importieren.");
    const imported = await repo.importPlayers(viewer.teamId, valid);
    invalidate();
    return { ok: true, imported, skipped: result.rows.length - valid.length };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function rotateCalendarTokenAction(): Promise<ActionResult> {
  try {
    const { repo, viewer } = await requireCoach();
    await repo.rotateCalendarToken(viewer.teamId);
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function setPlanShareAction(trainingId: string, enabled: boolean): Promise<ActionResult & { url?: string | null }> {
  try {
    if (typeof trainingId !== "string" || typeof enabled !== "boolean") throw new Error("Ungültige Anfrage.");
    const { repo, viewer } = await requireCoach();
    const training = await repo.getTraining(trainingId);
    if (!training || training.teamId !== viewer.teamId) throw new Error("Training nicht gefunden.");
    const token = await repo.setPlanShare(trainingId, enabled);
    return { ok: true, url: token ? `${await requestSiteUrl()}/plan/${token}` : null };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function updatePlayerAction(
  playerId: string,
  patch: { firstName: string; lastName: string; role: PlayerRole; jerseyNumber: number | null },
): Promise<ActionResult> {
  try {
    const { repo } = await requireCoach();
    if (!patch.firstName.trim()) throw new Error("Der Vorname darf nicht leer sein.");
    if (patch.role !== "skater" && patch.role !== "goalie") throw new Error("Ungültige Rolle.");
    if (patch.jerseyNumber !== null && (patch.jerseyNumber < 0 || patch.jerseyNumber > 99)) {
      throw new Error("Rückennummer zwischen 0 und 99.");
    }
    await repo.updatePlayer(playerId, { ...patch, firstName: patch.firstName.trim(), lastName: patch.lastName.trim() });
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function removePlayerAction(playerId: string): Promise<ActionResult> {
  try {
    const { repo } = await requireCoach();
    await repo.removePlayer(playerId);
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function removeCoachAction(userId: string): Promise<ActionResult> {
  try {
    const { repo, viewer } = await requireCoach();
    await repo.removeCoach(viewer.teamId, userId);
    invalidate();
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
    const repo = await getRepository();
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
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export interface TemplatePayload {
  name: string;
  focus: Focus;
  iceTimeMinutes: number;
  items: { exerciseId: string; durationMinutes: number }[];
}

/** Extra 2: aktuellen Plan als Vorlage für das eigene Team speichern */
export async function createTemplateAction(
  payload: TemplatePayload,
): Promise<{ ok: true; template: PlanTemplate } | { ok: false; error: string; proRequired?: Feature }> {
  try {
    const repo = await getRepository();
    const viewer = await repo.getViewer();
    if (viewer?.kind !== "coach") throw new Error("Nur Trainer können Vorlagen speichern.");
    const plan = await teamPlan(repo, viewer.teamId);
    if (!canAddTemplate(plan, (await repo.listTemplates(viewer.teamId)).length)) {
      return {
        ok: false,
        error: `Mit Gratis kannst du ${PLANS[plan].maxTemplates} Vorlagen speichern. ${proRequiredMessage("unlimitedTemplates")}`,
        proRequired: "unlimitedTemplates",
      };
    }
    const name = String(payload.name ?? "").trim().slice(0, 60);
    if (!name) throw new Error("Bitte einen Namen für die Vorlage eingeben.");
    if (!FOCUS_OPTIONS.includes(payload.focus)) throw new Error("Unbekannter Fokus.");
    const items = (payload.items ?? []).filter((i) => Number.isInteger(i.durationMinutes) && i.durationMinutes > 0);
    if (items.length === 0 || items.length > 30) throw new Error("Die Vorlage braucht mindestens eine Übung.");
    const known = new Set((await repo.listExercises()).map((e) => e.id));
    if (items.some((i) => !known.has(i.exerciseId))) throw new Error("Unbekannte Übung in der Vorlage.");
    const template = await repo.createTemplate(viewer.teamId, {
      name,
      focus: payload.focus,
      iceTimeMinutes: Math.min(180, Math.max(15, Math.round(payload.iceTimeMinutes))),
      items: items.map((i) => ({ exerciseId: i.exerciseId, durationMinutes: i.durationMinutes })),
    });
    return { ok: true, template };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function deleteTemplateAction(templateId: string): Promise<ActionResult> {
  try {
    const repo = await getRepository();
    const viewer = await repo.getViewer();
    if (viewer?.kind !== "coach") throw new Error("Nur Trainer können Vorlagen löschen.");
    await repo.deleteTemplate(templateId);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

/** Extra 3: eigene Übung fürs Team anlegen */
export async function createExerciseAction(
  _prev: (ActionResult & { errors?: string[]; createdName?: string }) | null,
  formData: FormData,
): Promise<ActionResult & { errors?: string[]; createdName?: string }> {
  try {
    const repo = await getRepository();
    const viewer = await repo.getViewer();
    if (viewer?.kind !== "coach") throw new Error("Nur Trainer können Übungen hinzufügen.");
    const parsed = parseExerciseForm(formData);
    if (!parsed.ok) return { ok: false, error: "Bitte die markierten Angaben prüfen.", errors: parsed.errors };
    const exercise = await repo.createExercise(viewer.teamId, parsed.input);
    invalidate();
    return { ok: true, createdName: exercise.name };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function deleteExerciseAction(exerciseId: string): Promise<ActionResult> {
  try {
    const repo = await getRepository();
    const viewer = await repo.getViewer();
    if (viewer?.kind !== "coach") throw new Error("Nur Trainer können Übungen löschen.");
    await repo.deleteExercise(exerciseId);
    invalidate();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function magicLinkAction(
  _prev: (ActionResult & { sentTo?: string }) | null,
  formData: FormData,
): Promise<ActionResult & { sentTo?: string }> {
  if (dataSource() !== "supabase") return { ok: false, error: "Im Demo-Modus ist keine Anmeldung nötig." };
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "Bitte eine gültige E-Mail-Adresse eingeben." };
  const next = String(formData.get("next") ?? "/");
  const origin = await requestSiteUrl();
  const { createSupabaseServerClient } = await import("@/lib/data/supabase-repository");
  const sb = await createSupabaseServerClient();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next.startsWith("/") ? next : "/")}`,
    },
  });
  if (error) return { ok: false, error: "Der Link konnte nicht verschickt werden. Bitte später nochmals versuchen." };
  return { ok: true, sentTo: email };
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
  const next = String(formData.get("next") ?? "/");
  invalidate();
  redirect(next.startsWith("/") ? next : "/");
}

export async function signOutAction() {
  if (dataSource() !== "supabase") return;
  const { createSupabaseServerClient } = await import("@/lib/data/supabase-repository");
  const sb = await createSupabaseServerClient();
  await sb.auth.signOut();
  invalidate();
  redirect("/login");
}
