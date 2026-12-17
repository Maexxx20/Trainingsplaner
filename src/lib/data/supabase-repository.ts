import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NewTraining, PlayerPatch, Repository } from "./repository";
import type { ExerciseInput } from "../exercise-input";
import type { ImportPlayer } from "../csv-import";
import type { Subscription } from "../plans";
import type {
  Attendance,
  AttendanceStatus,
  CalendarFeed,
  Coach,
  CurrentUser,
  Exercise,
  Player,
  PlayerRole,
  PlanTemplate,
  SavedPlan,
  SharedPlan,
  Team,
  Training,
  Viewer,
} from "../types";

export async function createSupabaseServerClient(): Promise<SupabaseClient> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      "DATA_SOURCE=supabase, aber NEXT_PUBLIC_SUPABASE_URL oder NEXT_PUBLIC_SUPABASE_ANON_KEY fehlt.",
    );
  }
  const cookieStore = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // In Server Components duerfen keine Cookies gesetzt werden; der Proxy erneuert die Session.
        }
      },
    },
  });
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const mapPlayer = (r: any): Player => ({
  id: r.id,
  teamId: r.team_id,
  firstName: r.first_name,
  lastName: r.last_name,
  role: r.role,
  jerseyNumber: r.jersey_number,
});

const mapTraining = (r: any): Training => ({
  id: r.id,
  teamId: r.team_id,
  date: r.training_date,
  startTime: String(r.start_time).slice(0, 5),
  iceTimeMinutes: r.ice_time_minutes,
  focus: r.focus,
  location: r.location,
  notes: r.notes,
  seriesId: r.series_id ?? null,
});

const mapTeam = (r: any): Team => ({
  id: r.id,
  name: r.name,
  clubName: r.club_name ?? "",
  timezone: r.timezone,
  inviteCode: r.invite_code,
  calendarToken: r.calendar_token ?? "",
});

const mapExercise = (r: any): Exercise => ({
  id: r.id,
  name: r.name,
  description: r.description,
  focus: r.focus ?? [],
  category: r.category,
  minPlayers: r.min_players,
  maxPlayers: r.max_players,
  goalies: r.goalies_required,
  durationMin: r.duration_min,
  durationMax: r.duration_max,
  intensity: r.intensity,
  area: r.area,
  family: r.family ?? undefined,
  teamId: r.team_id ?? null,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

const FRIENDLY: Record<string, string> = {
  "42501": "Dafür fehlen dir die Rechte.",
  P0002: "Diesen Code gibt es nicht.",
  P0429: "Zu viele Versuche. Bitte in ein paar Minuten nochmals.",
  "23514": "Eine Eingabe ist zu lang oder ungültig.",
};

function check<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) throw new Error(FRIENDLY[res.error.code ?? ""] ?? res.error.message);
  return res.data;
}

export class SupabaseRepository implements Repository {
  readonly source = "supabase" as const;

  private async client() {
    return createSupabaseServerClient();
  }

  async getCurrentUser(): Promise<CurrentUser | null> {
    const sb = await this.client();
    const { data } = await sb.auth.getUser();
    if (!data.user) return null;
    return {
      id: data.user.id,
      email: data.user.email ?? null,
      name: (data.user.user_metadata?.name as string | undefined) ?? null,
    };
  }

  async getViewer(): Promise<Viewer | null> {
    const sb = await this.client();
    const { data } = await sb.auth.getUser();
    const user = data.user;
    if (!user) return null;

    const coach = await sb
      .from("team_coaches")
      .select("team_id, display_name, teams(coach_id)")
      .eq("user_id", user.id)
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (coach.data) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const team = coach.data.teams as any;
      return {
        kind: "coach",
        teamId: coach.data.team_id,
        userId: user.id,
        name: coach.data.display_name,
        isOwner: team?.coach_id === user.id,
      };
    }
    const player = await sb
      .from("players")
      .select("*")
      .eq("user_id", user.id)
      .eq("active", true)
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (player.data) {
      const p = mapPlayer(player.data);
      return { kind: "player", teamId: p.teamId, userId: user.id, name: `${p.firstName} ${p.lastName}`, player: p };
    }
    return null;
  }

  async getTeam(teamId: string): Promise<Team | null> {
    const sb = await this.client();
    const r = check(await sb.from("teams").select("*").eq("id", teamId).maybeSingle());
    return r ? mapTeam(r) : null;
  }

  async createTeam(input: { name: string; clubName: string; coachName: string }): Promise<Team> {
    const sb = await this.client();
    const id = check(
      await sb.rpc("create_team", { p_name: input.name, p_club_name: input.clubName, p_coach_name: input.coachName }),
    ) as string;
    const team = await this.getTeam(id);
    if (!team) throw new Error("Team konnte nicht angelegt werden.");
    return team;
  }

  async previewTeam(inviteCode: string) {
    const sb = await this.client();
    const rows = check(await sb.rpc("team_preview", { p_code: inviteCode })) as
      | { team_id: string; name: string; club_name: string | null }[]
      | null;
    const r = rows?.[0];
    return r ? { id: r.team_id, name: r.name, clubName: r.club_name ?? "" } : null;
  }

  async joinTeam(inviteCode: string, input: { firstName: string; lastName: string; role: PlayerRole }) {
    const sb = await this.client();
    const team = check(
      await sb.rpc("join_team", {
        p_code: inviteCode,
        p_first_name: input.firstName,
        p_last_name: input.lastName,
        p_role: input.role,
      }),
    );
    if (!team) throw new Error("Diesen Teamcode gibt es nicht.");
  }

  async getCoachInviteCode(teamId: string) {
    const sb = await this.client();
    const r = check(await sb.from("team_secrets").select("coach_invite_code").eq("team_id", teamId).maybeSingle());
    return r?.coach_invite_code ?? null;
  }

  async joinTeamAsCoach(coachCode: string, displayName: string) {
    const sb = await this.client();
    const team = check(await sb.rpc("join_team_as_coach", { p_code: coachCode, p_display_name: displayName }));
    if (!team) throw new Error("Diesen Trainer-Code gibt es nicht.");
  }

  async listCoaches(teamId: string): Promise<Coach[]> {
    const sb = await this.client();
    const [rows, team] = await Promise.all([
      sb.from("team_coaches").select("*").eq("team_id", teamId).order("created_at"),
      sb.from("teams").select("coach_id").eq("id", teamId).maybeSingle(),
    ]);
    return (check(rows) ?? []).map((r) => ({
      teamId: r.team_id,
      userId: r.user_id,
      name: r.display_name,
      isOwner: r.user_id === team.data?.coach_id,
    }));
  }

  async removeCoach(teamId: string, userId: string) {
    const sb = await this.client();
    const res = check(
      await sb.from("team_coaches").delete().eq("team_id", teamId).eq("user_id", userId).select("user_id"),
    );
    if (!res?.length) throw new Error("Nur wer das Team erstellt hat, kann andere Trainer entfernen.");
  }

  async listPlayers(teamId: string) {
    const sb = await this.client();
    const rows = check(
      await sb.from("players").select("*").eq("team_id", teamId).eq("active", true).order("last_name"),
    );
    return (rows ?? []).map(mapPlayer);
  }

  async importPlayers(teamId: string, players: ImportPlayer[]) {
    if (!players.length) return 0;
    const sb = await this.client();
    const inserted = check(
      await sb
        .from("players")
        .insert(
          players.map((p) => ({
            team_id: teamId,
            first_name: p.firstName,
            last_name: p.lastName,
            role: p.role,
            jersey_number: p.jerseyNumber,
          })),
        )
        .select("id"),
    ) as { id: string }[];
    const contacts = players.flatMap((p, i) => (p.email && inserted[i] ? [{ player_id: inserted[i].id, email: p.email }] : []));
    if (contacts.length) check(await sb.from("player_contacts").insert(contacts));
    return inserted.length;
  }

  async exportMyData() {
    const sb = await this.client();
    const data = check(await sb.rpc("export_my_data"));
    if (!data) throw new Error("Bitte zuerst anmelden.");
    return data;
  }

  async deleteMyAccount() {
    const sb = await this.client();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = check(await sb.rpc("delete_my_account")) as any;
    await sb.auth.signOut().catch(() => {});
    return {
      deletedTeams: r?.deleted_teams ?? 0,
      transferredTeams: r?.transferred_teams ?? 0,
      deletedPlayerEntries: r?.deleted_player_entries ?? 0,
    };
  }

  async getMyReminderSetting(): Promise<boolean | null> {
    const sb = await this.client();
    const value = check(await sb.rpc("my_reminder_setting"));
    return typeof value === "boolean" ? value : null;
  }

  async setMyReminders(enabled: boolean) {
    const sb = await this.client();
    check(await sb.rpc("set_my_reminders", { p_enabled: enabled }));
  }

  async getTeamSubscription(teamId: string): Promise<Subscription | null> {
    const sb = await this.client();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = check(await sb.rpc("team_subscription", { p_team: teamId })) as any;
    if (!r) return null;
    return {
      plan: r.plan === "pro" ? "pro" : "free",
      status: r.status,
      currentPeriodEnd: r.current_period_end ?? null,
      cancelAtPeriodEnd: !!r.cancel_at_period_end,
    };
  }

  async getCalendarFeed(token: string): Promise<CalendarFeed | null> {
    if (token.length < 24) return null;
    const sb = await this.client();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows = check(await sb.rpc("team_calendar", { p_token: token })) as any[] | null;
    if (!rows?.length) return null;
    return {
      teamName: rows[0].team_name,
      clubName: rows[0].club_name ?? null,
      timezone: rows[0].timezone,
      trainings: rows
        .filter((r) => r.training_id)
        .map((r) => ({
          id: r.training_id,
          date: r.training_date,
          startTime: String(r.start_time).slice(0, 5),
          iceTimeMinutes: r.ice_time_minutes,
          focus: r.focus,
          location: r.location,
        })),
    };
  }

  async rotateCalendarToken(teamId: string) {
    const sb = await this.client();
    return check(await sb.rpc("rotate_calendar_token", { p_team: teamId })) as string;
  }

  async setPlanShare(trainingId: string, enabled: boolean) {
    const sb = await this.client();
    return (check(await sb.rpc("set_plan_share", { p_training: trainingId, p_enabled: enabled })) as string | null) ?? null;
  }

  async getSharedPlan(token: string): Promise<SharedPlan | null> {
    if (token.length < 24) return null;
    const sb = await this.client();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = check(await sb.rpc("shared_plan", { p_token: token })) as any;
    if (!r) return null;
    return {
      teamName: r.team_name,
      clubName: r.club_name ?? null,
      timezone: r.timezone,
      training: {
        id: r.training.id,
        date: r.training.training_date,
        startTime: String(r.training.start_time).slice(0, 5),
        iceTimeMinutes: r.training.ice_time_minutes,
        focus: r.training.focus,
        location: r.training.location,
      },
      plan: {
        iceTimeMinutes: r.plan.ice_time_minutes,
        focus: r.plan.focus,
        fieldPlayers: r.plan.field_players,
        goalies: r.plan.goalies,
        updatedAt: r.plan.updated_at,
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      items: (r.items ?? []).map((i: any) => ({
        exercise: { id: i.exercise_id, name: i.name, description: i.description, category: i.category, area: i.area, intensity: i.intensity },
        startMinute: i.start_minute,
        durationMinutes: i.duration_minutes,
      })),
    };
  }

  async addPlayer(
    teamId: string,
    input: { firstName: string; lastName: string; role: PlayerRole; jerseyNumber: number | null },
  ) {
    const sb = await this.client();
    check(
      await sb.from("players").insert({
        team_id: teamId,
        first_name: input.firstName,
        last_name: input.lastName,
        role: input.role,
        jersey_number: input.jerseyNumber,
      }),
    );
  }

  async updatePlayer(playerId: string, patch: PlayerPatch) {
    const sb = await this.client();
    const row: Record<string, unknown> = {};
    if (patch.firstName !== undefined) row.first_name = patch.firstName;
    if (patch.lastName !== undefined) row.last_name = patch.lastName;
    if (patch.role !== undefined) row.role = patch.role;
    if (patch.jerseyNumber !== undefined) row.jersey_number = patch.jerseyNumber;
    const res = check(await sb.from("players").update(row).eq("id", playerId).select("id"));
    if (!res?.length) throw new Error("Spieler nicht gefunden oder keine Berechtigung.");
  }

  async removePlayer(playerId: string) {
    const sb = await this.client();
    const res = check(await sb.from("players").update({ active: false }).eq("id", playerId).select("id"));
    if (!res?.length) throw new Error("Spieler nicht gefunden oder keine Berechtigung.");
  }

  async listTrainings(teamId: string, opts?: { from?: string; to?: string }) {
    const sb = await this.client();
    let q = sb.from("trainings").select("*").eq("team_id", teamId);
    if (opts?.from) q = q.gte("training_date", opts.from);
    if (opts?.to) q = q.lte("training_date", opts.to);
    const rows = check(await q.order("training_date").order("start_time"));
    return (rows ?? []).map(mapTraining);
  }

  async getTraining(trainingId: string) {
    const sb = await this.client();
    const r = check(await sb.from("trainings").select("*").eq("id", trainingId).maybeSingle());
    return r ? mapTraining(r) : null;
  }

  async createTrainings(teamId: string, inputs: NewTraining[], seriesId: string | null = null) {
    const sb = await this.client();
    const rows = check(
      await sb
        .from("trainings")
        .insert(
          inputs.map((input) => ({
            team_id: teamId,
            training_date: input.date,
            start_time: input.startTime,
            ice_time_minutes: input.iceTimeMinutes,
            focus: input.focus,
            location: input.location,
            notes: input.notes,
            series_id: seriesId,
          })),
        )
        .select("*"),
    );
    return (rows ?? []).map(mapTraining);
  }

  async deleteTraining(trainingId: string, opts?: { futureOfSeries?: boolean }) {
    const sb = await this.client();
    const t = await this.getTraining(trainingId);
    if (!t) throw new Error("Training nicht gefunden.");
    const q =
      opts?.futureOfSeries && t.seriesId
        ? sb.from("trainings").delete().eq("series_id", t.seriesId).gte("training_date", t.date)
        : sb.from("trainings").delete().eq("id", trainingId);
    const res = check(await q.select("id"));
    if (!res?.length) throw new Error("Keine Berechtigung, dieses Training zu löschen.");
    return res.length;
  }

  async listAttendance(trainingIds: string[]): Promise<Attendance[]> {
    if (trainingIds.length === 0) return [];
    const sb = await this.client();
    const rows = check(await sb.from("attendance").select("*").in("training_id", trainingIds));
    return (rows ?? []).map((r) => ({
      trainingId: r.training_id,
      playerId: r.player_id,
      status: r.status,
      updatedAt: r.updated_at,
    }));
  }

  async setAttendance(trainingId: string, playerId: string, status: AttendanceStatus) {
    const sb = await this.client();
    // Anmeldeschluss und "nur eigene Anmeldung" erzwingt die RLS-Policy in der Datenbank.
    const res = await sb
      .from("attendance")
      .upsert({ training_id: trainingId, player_id: playerId, status }, { onConflict: "training_id,player_id" });
    if (res.error) {
      throw new Error(
        res.error.code === "42501"
          ? "Änderung nicht erlaubt (Anmeldeschluss vorbei oder fremde Anmeldung)."
          : res.error.message,
      );
    }
  }

  async listExercises() {
    const sb = await this.client();
    const rows = check(await sb.from("exercises").select("*").order("id"));
    return (rows ?? []).map(mapExercise);
  }

  async getPlan(trainingId: string): Promise<SavedPlan | null> {
    const sb = await this.client();
    const plan = check(
      await sb
        .from("training_plans")
        .select("*, training_plan_items(*)")
        .eq("training_id", trainingId)
        .maybeSingle(),
    );
    if (!plan) return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const items = [...((plan as any).training_plan_items ?? [])].sort((a, b) => a.position - b.position);
    return {
      trainingId: plan.training_id,
      iceTimeMinutes: plan.ice_time_minutes,
      focus: plan.focus,
      fieldPlayers: plan.field_players,
      goalies: plan.goalies,
      seed: plan.seed,
      generator: plan.generator,
      updatedAt: plan.updated_at,
      shareToken: plan.share_token ?? null,
      items: items.map((i) => ({
        exerciseId: i.exercise_id,
        startMinute: i.start_minute,
        durationMinutes: i.duration_minutes,
      })),
    };
  }

  async savePlan(plan: Omit<SavedPlan, "updatedAt">) {
    const sb = await this.client();
    const { data: auth } = await sb.auth.getUser();
    const saved = check(
      await sb
        .from("training_plans")
        .upsert(
          {
            training_id: plan.trainingId,
            ice_time_minutes: plan.iceTimeMinutes,
            focus: plan.focus,
            field_players: plan.fieldPlayers,
            goalies: plan.goalies,
            seed: plan.seed,
            generator: plan.generator,
            created_by: auth.user?.id ?? null,
          },
          { onConflict: "training_id" },
        )
        .select("id")
        .single(),
    );
    if (!saved) throw new Error("Plan konnte nicht gespeichert werden.");
    check(await sb.from("training_plan_items").delete().eq("plan_id", saved.id));
    if (plan.items.length) {
      check(
        await sb.from("training_plan_items").insert(
          plan.items.map((it, i) => ({
            plan_id: saved.id,
            position: i,
            exercise_id: it.exerciseId,
            start_minute: it.startMinute,
            duration_minutes: it.durationMinutes,
          })),
        ),
      );
    }
  }

  async createExercise(teamId: string, input: ExerciseInput): Promise<Exercise> {
    const sb = await this.client();
    const row = check(
      await sb
        .from("exercises")
        .insert({
          id: `team-${crypto.randomUUID().slice(0, 8)}`,
          team_id: teamId,
          name: input.name,
          description: input.description,
          focus: input.focus,
          category: input.category,
          min_players: input.minPlayers,
          max_players: input.maxPlayers,
          goalies_required: input.goalies,
          duration_min: input.durationMin,
          duration_max: input.durationMax,
          intensity: input.intensity,
          area: input.area,
        })
        .select("*")
        .single(),
    );
    if (!row) throw new Error("Übung konnte nicht gespeichert werden.");
    return mapExercise(row);
  }

  async deleteExercise(exerciseId: string) {
    const sb = await this.client();
    const res = await sb.from("exercises").delete().eq("id", exerciseId).not("team_id", "is", null).select("id");
    if (res.error?.code === "23503") {
      throw new Error("Diese Übung steckt in einem gespeicherten Plan und kann nicht gelöscht werden.");
    }
    const rows = check(res);
    if (!rows || rows.length === 0) throw new Error("Nur eigene Übungen deines Teams können gelöscht werden.");
  }

  async listTemplates(teamId: string): Promise<PlanTemplate[]> {
    const sb = await this.client();
    const rows = check(
      await sb.from("plan_templates").select("*").eq("team_id", teamId).order("created_at", { ascending: false }),
    );
    return (rows ?? []).map(mapTemplate);
  }

  async createTemplate(teamId: string, input: Omit<PlanTemplate, "id" | "teamId" | "createdAt">): Promise<PlanTemplate> {
    const sb = await this.client();
    const { data: auth } = await sb.auth.getUser();
    const row = check(
      await sb
        .from("plan_templates")
        .insert({
          team_id: teamId,
          name: input.name,
          focus: input.focus,
          ice_time_minutes: input.iceTimeMinutes,
          items: input.items,
          created_by: auth.user?.id ?? null,
        })
        .select("*")
        .single(),
    );
    if (!row) throw new Error("Vorlage konnte nicht gespeichert werden.");
    return mapTemplate(row);
  }

  async deleteTemplate(templateId: string) {
    const sb = await this.client();
    check(await sb.from("plan_templates").delete().eq("id", templateId));
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapTemplate(r: any): PlanTemplate {
  return {
    id: r.id,
    teamId: r.team_id,
    name: r.name,
    focus: r.focus,
    iceTimeMinutes: r.ice_time_minutes,
    items: Array.isArray(r.items) ? r.items : [],
    createdAt: r.created_at,
  };
}
