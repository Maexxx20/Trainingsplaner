// E-Mail-Erinnerung «Training morgen, bitte an- oder abmelden» (vorbereitet, ohne echten Versand).
// Ablauf: ein täglicher Cron-Aufruf (/api/cron/erinnerungen) holt alle Spieler mit E-Mail, die sich
// für ein Training von morgen noch nicht an- oder abgemeldet haben, und schickt ihnen über den
// austauschbaren EmailSender eine kurze Nachricht.
import type { EmailMessage, EmailSender } from "./email/sender";
import { FOCUS_LABELS } from "./labels";
import { addDays, formatDateLong, isRegistrationOpen, toZoned } from "./time";
import type { Focus } from "./types";

export interface ReminderJob {
  trainingId: string;
  teamName: string;
  date: string;
  startTime: string;
  location: string | null;
  focus: Focus;
  playerId: string;
  firstName: string;
  email: string;
}

export interface ReminderRun {
  day: string;
  sender: string;
  delivers: boolean;
  candidates: number;
  sent: number;
  skipped: number;
  failed: number;
}

/** Der Tag, für den heute erinnert wird: morgen (Zürcher Zeit). */
export function reminderDay(now: Date = new Date()): string {
  return addDays(toZoned(now).date, 1);
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function buildReminderEmail(job: Omit<ReminderJob, "email" | "playerId" | "trainingId"> & { email?: string }, siteUrl: string): Omit<EmailMessage, "to"> {
  const when = `${formatDateLong(job.date)}, ${job.startTime} Uhr`;
  const where = job.location ? `, ${job.location}` : "";
  const link = `${siteUrl}/trainings`;
  const subject = `Training morgen (${job.startTime} Uhr): bitte an- oder abmelden`;
  const text = [
    `Hoi ${job.firstName}`,
    "",
    `Morgen ist Training mit ${job.teamName}: ${when}${where}.`,
    `Schwerpunkt: ${FOCUS_LABELS[job.focus]}.`,
    "",
    "Du hast dich noch nicht an- oder abgemeldet. Ein Klick genügt, damit dein Trainer planen kann:",
    link,
    "",
    "Sportliche Grüsse",
    "Eistraining",
    "",
    `Keine Erinnerungen mehr? In deinem Konto ausschalten: ${siteUrl}/konto`,
  ].join("\n");
  const html = `<!doctype html><html lang="de"><body style="font-family:system-ui,sans-serif;color:#0f172a;line-height:1.5">
<p>Hoi ${escapeHtml(job.firstName)}</p>
<p>Morgen ist Training mit <strong>${escapeHtml(job.teamName)}</strong>: ${escapeHtml(when + where)}.<br>Schwerpunkt: ${escapeHtml(FOCUS_LABELS[job.focus])}.</p>
<p>Du hast dich noch nicht an- oder abgemeldet. Ein Klick genügt, damit dein Trainer planen kann:</p>
<p><a href="${escapeHtml(link)}" style="display:inline-block;background:#0f172a;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">An- oder abmelden</a></p>
<p>Sportliche Grüsse<br>Eistraining</p>
<p style="font-size:12px;color:#475569">Keine Erinnerungen mehr? <a href="${escapeHtml(siteUrl)}/konto">In deinem Konto ausschalten</a>.</p>
</body></html>`;
  return { subject, text, html, listUnsubscribe: `<${siteUrl}/konto>` };
}

/**
 * Erinnerungen verschicken. Doppelte Adressen pro Training werden übersprungen; Trainings,
 * bei denen die Anmeldung schon geschlossen ist, ebenfalls.
 */
export async function sendReminders(
  jobs: ReminderJob[],
  sender: EmailSender,
  opts: { siteUrl: string; day: string; now?: Date; dryRun?: boolean },
): Promise<ReminderRun> {
  const run: ReminderRun = { day: opts.day, sender: sender.name, delivers: sender.delivers, candidates: jobs.length, sent: 0, skipped: 0, failed: 0 };
  const seen = new Set<string>();
  for (const job of jobs) {
    const key = `${job.trainingId}:${job.email.toLowerCase()}`;
    if (seen.has(key) || !isRegistrationOpen({ date: job.date, startTime: job.startTime }, opts.now ?? new Date())) {
      run.skipped++;
      continue;
    }
    seen.add(key);
    if (opts.dryRun) continue;
    const res = await sender.send({ to: job.email, ...buildReminderEmail(job, opts.siteUrl) }).catch(() => ({ ok: false }));
    if (res.ok) run.sent++;
    else run.failed++;
  }
  return run;
}
