import "server-only";
import { createClient } from "@supabase/supabase-js";
import { dataSource } from "./data";
import { mockReminderJobs } from "./data/mock-repository";
import type { ReminderJob } from "./reminders";

export class ReminderSetupError extends Error {}

/**
 * Empfänger für einen Tag laden. Im Supabase-Modus braucht der Server-Job den Service-Schlüssel
 * (SUPABASE_SERVICE_ROLE_KEY), weil er teamübergreifend liest. Der Schlüssel bleibt auf dem Server.
 */
export async function loadReminderJobs(day: string): Promise<ReminderJob[]> {
  if (dataSource() !== "supabase") return mockReminderJobs(day);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new ReminderSetupError("SUPABASE_SERVICE_ROLE_KEY fehlt. Ohne diesen Schlüssel können keine Erinnerungen vorbereitet werden.");
  }
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.rpc("reminder_jobs", { p_day: day });
  if (error) throw new ReminderSetupError(`Datenbank: ${error.message}`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data ?? []) as any[]).map((r) => ({
    trainingId: r.training_id,
    teamName: r.team_name,
    date: r.training_date,
    startTime: String(r.start_time).slice(0, 5),
    location: r.location,
    focus: r.focus,
    playerId: r.player_id,
    firstName: r.first_name,
    email: r.email,
  }));
}
