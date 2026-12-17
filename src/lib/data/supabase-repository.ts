import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NewTraining, Repository } from "./repository";
import type {
  Attendance,
  AttendanceStatus,
  Exercise,
  Player,
  SavedPlan,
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
});
/* eslint-enable @typescript-eslint/no-explicit-any */

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export class SupabaseRepository implements Repository {
  readonly source = "supabase" as const;

  private async client() {
    return createSupabaseServerClient();
  }

  async getViewer(): Promise<Viewer | null> {
    const sb = await this.client();
    const { data } = await sb.auth.getUser();
    const user = data.user;
    if (!user) return null;

    const team = await sb.from("teams").select("id").eq("coach_id", user.id).limit(1).maybeSingle();
    if (team.data) {
      return {
        kind: "coach",
        teamId: team.data.id,
        userId: user.id,
        name: (user.user_metadata?.name as string | undefined) ?? user.email ?? "Trainer",
      };
    }
    const player = await sb.from("players").select("*").eq("user_id", user.id).limit(1).maybeSingle();
    if (player.data) {
      const p = mapPlayer(player.data);
      return {
        kind: "player",
        teamId: p.teamId,
        userId: user.id,
        name: `${p.firstName} ${p.lastName}`,
        player: p,
      };
    }
    return null;
  }

  async getTeam(teamId: string): Promise<Team | null> {
    const sb = await this.client();
    const r = check(await sb.from("teams").select("*").eq("id", teamId).maybeSingle());
    return r ? { id: r.id, name: r.name, clubName: r.club_name ?? "", timezone: r.timezone } : null;
  }

  async listPlayers(teamId: string) {
    const sb = await this.client();
    const rows = check(
      await sb.from("players").select("*").eq("team_id", teamId).eq("active", true).order("last_name"),
    );
    return (rows ?? []).map(mapPlayer);
  }

  async listTrainings(teamId: string, opts?: { from?: string }) {
    const sb = await this.client();
    let q = sb.from("trainings").select("*").eq("team_id", teamId);
    if (opts?.from) q = q.gte("training_date", opts.from);
    const rows = check(await q.order("training_date").order("start_time"));
    return (rows ?? []).map(mapTraining);
  }

  async getTraining(trainingId: string) {
    const sb = await this.client();
    const r = check(await sb.from("trainings").select("*").eq("id", trainingId).maybeSingle());
    return r ? mapTraining(r) : null;
  }

  async createTraining(teamId: string, input: NewTraining) {
    const sb = await this.client();
    const r = check(
      await sb
        .from("trainings")
        .insert({
          team_id: teamId,
          training_date: input.date,
          start_time: input.startTime,
          ice_time_minutes: input.iceTimeMinutes,
          focus: input.focus,
          location: input.location,
          notes: input.notes,
        })
        .select("*")
        .single(),
    );
    return mapTraining(r);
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
}
