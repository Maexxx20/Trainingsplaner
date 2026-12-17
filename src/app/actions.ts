"use server";

import { isLocale, LOCALE_COOKIE } from "@/i18n/config";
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
import { MAX, id, int, oneOf, text } from "@/lib/validate";
import { RATE_LIMITS, hit, rateLimitMessage } from "@/lib/rate-limit";
import { clientIp } from "@/lib/client-ip";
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
    const location = text(formData.get("location"), MAX.location, "Ort") || null;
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
    const name = text(formData.get("teamName"), MAX.teamName, "einen Teamnamen", { required: true });
    await repo.createTeam({
      name,
      clubName: text(formData.get("clubName"), MAX.clubName, "Club"),
      coachName: text(formData.get("coachName"), MAX.personName, "Dein Name"),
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
    const limit = hit("teamCode", await clientIp(), RATE_LIMITS.teamCode);
    if (!limit.ok) throw new Error(rateLimitMessage(limit));
    const role: PlayerRole = oneOf(formData.get("role") ?? "skater", ["skater", "goalie"] as const, "Rolle");
    const firstName = text(formData.get("firstName"), MAX.personName, "deinen Vornamen", { required: true });
    const viewer = await repo.getViewer();
    if (viewer?.kind === "coach") throw new Error("Du bist bereits Trainer eines Teams.");
    await repo.joinTeam(text(formData.get("code"), MAX.code, "Teamcode", { required: true }), {
      firstName,
      lastName: text(formData.get("lastName"), MAX.personName, "Nachname"),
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
    const limit = hit("teamCode", await clientIp(), RATE_LIMITS.teamCode);
    if (!limit.ok) throw new Error(rateLimitMessage(limit));
    await repo.joinTeamAsCoach(
      text(formData.get("code"), MAX.code, "Trainer-Code", { required: true }),
      text(formData.get("displayName"), MAX.personName, "Dein Name"),
    );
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
    const firstName = text(formData.get("firstName"), MAX.personName, "einen Vornamen", { required: true });
    const jersey = text(formData.get("jerseyNumber"), 3, "Rückennummer");
    await repo.addPlayer(viewer.teamId, {
      firstName,
      lastName: text(formData.get("lastName"), MAX.personName, "Nachname"),
      role: formData.get("role") === "goalie" ? "goalie" : "skater",
      jerseyNumber: jersey ? int(jersey, 0, 99, "Rückennummer") : null,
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
    if (!patch || typeof patch !== "object") throw new Error("Ungültige Anfrage.");
    await repo.updatePlayer(id(playerId, "Spieler"), {
      firstName: text(patch.firstName, MAX.personName, "einen Vornamen", { required: true }),
      lastName: text(patch.lastName, MAX.personName, "Nachname"),
      role: oneOf(patch.role, ["skater", "goalie"] as const, "Rolle"),
      jerseyNumber: patch.jerseyNumber === null ? null : int(patch.jerseyNumber, 0, 99, "Rückennummer"),
    });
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
    if (!payload || typeof payload !== "object" || !Array.isArray(payload.items)) throw new Error("Ungültige Anfrage.");
    payload = {
      trainingId: id(payload.trainingId, "Training"),
      iceTimeMinutes: int(payload.iceTimeMinutes, 15, 180, "Eiszeit"),
      focus: oneOf(payload.focus, FOCUS_OPTIONS, "Fokus"),
      fieldPlayers: int(payload.fieldPlayers, 0, 60, "Feldspieler"),
      goalies: int(payload.goalies, 0, 6, "Goalies"),
      seed: payload.seed === null ? null : int(payload.seed, 0, 2 ** 31, "Seed"),
      generator: text(payload.generator, MAX.generator, "Generator") || "rule-based",
      items: payload.items.slice(0, MAX.planItems + 1).map((i) => ({
        exerciseId: text(i?.exerciseId, 64, "Übung", { required: true }),
        startMinute: int(i?.startMinute, 0, 180, "Startminute"),
        durationMinutes: int(i?.durationMinutes, 1, 180, "Dauer"),
      })),
    };
    if (payload.items.length > MAX.planItems) throw new Error("Zu viele Übungen im Plan.");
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
  const email = String(formData.get("email") ?? "").trim().slice(0, 254);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "Bitte eine gültige E-Mail-Adresse eingeben." };
  const limit = hit("magicLink", await clientIp(), RATE_LIMITS.magicLink);
  if (!limit.ok) return { ok: false, error: rateLimitMessage(limit) };
  const next = String(formData.get("next") ?? "/").slice(0, 200);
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

/** Konto löschen (Phase 6). Bestätigung: das Wort LÖSCHEN muss eingetippt werden. */
export async function deleteAccountAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== "LÖSCHEN") {
      throw new Error("Bitte zur Bestätigung LÖSCHEN eintippen.");
    }
    const repo = await getRepository();
    if (!(await repo.getCurrentUser())) throw new Error("Bitte zuerst anmelden.");
    await repo.deleteMyAccount();
    if (repo.source === "mock") {
      // Demo: als neue Person weitermachen
      (await cookies()).set(VIEWER_COOKIE, `${NEWCOMER_PREFIX}${randomCode(6).toLowerCase()}`, DEMO_COOKIE_OPTIONS);
    }
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
  invalidate();
  redirect("/konto/geloescht");
}

export async function signOutAction() {
  if (dataSource() !== "supabase") return;
  const { createSupabaseServerClient } = await import("@/lib/data/supabase-repository");
  const sb = await createSupabaseServerClient();
  await sb.auth.signOut();
  invalidate();
  redirect("/login");
}

/** E-Mail-Erinnerungen ein- oder ausschalten (Extra 1) */
export async function setRemindersAction(formData: FormData): Promise<void> {
  const repo = await getRepository();
  if (!(await repo.getCurrentUser())) return;
  await repo.setMyReminders(String(formData.get("enabled")) === "true");
  invalidate();
}

/** Sprache wählen (Extra 2). Deutsch ist vollständig, Französisch erst als Struktur. */
export async function setLocaleAction(formData: FormData): Promise<void> {
  const value = String(formData.get("locale") ?? "");
  if (!isLocale(value)) return;
  (await cookies()).set(LOCALE_COOKIE, value, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  invalidate();
}
