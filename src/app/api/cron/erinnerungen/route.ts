import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { getEmailSender } from "@/lib/email/sender";
import { loadReminderJobs, ReminderSetupError } from "@/lib/reminder-source";
import { reminderDay, sendReminders } from "@/lib/reminders";
import { siteUrl } from "@/lib/env";

// Täglicher Job (Vercel Cron, siehe vercel.json): Erinnerung an Spieler, die sich für ein Training
// von morgen noch nicht an- oder abgemeldet haben. Heute ohne echten Versand (EMAIL_PROVIDER).
// Geschützt mit CRON_SECRET: Vercel schickt "Authorization: Bearer <CRON_SECRET>" automatisch mit.
// ?probe=1 zählt nur, ohne etwas zu verschicken.

function authorized(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return Response.json({ ok: false, error: "Erinnerungen sind nicht eingerichtet (CRON_SECRET fehlt)." }, { status: 503 });
  }
  if (!authorized(request.headers.get("authorization"), secret)) {
    return Response.json({ ok: false, error: "Nicht berechtigt." }, { status: 401 });
  }
  const url = new URL(request.url);
  const day = url.searchParams.get("tag")?.match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? reminderDay();
  try {
    const jobs = await loadReminderJobs(day);
    const run = await sendReminders(jobs, getEmailSender(), {
      siteUrl: siteUrl(url.origin),
      day,
      dryRun: url.searchParams.get("probe") === "1",
    });
    return Response.json({ ok: true, ...run });
  } catch (e) {
    if (e instanceof ReminderSetupError) return Response.json({ ok: false, error: e.message }, { status: 503 });
    console.error("Erinnerungen fehlgeschlagen", e);
    return Response.json({ ok: false, error: "Erinnerungen fehlgeschlagen." }, { status: 500 });
  }
}
