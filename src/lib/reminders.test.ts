import { describe, expect, it } from "vitest";
import { OutboxEmailSender, getEmailSender, maskEmail } from "./email/sender";
import { buildReminderEmail, reminderDay, sendReminders, type ReminderJob } from "./reminders";

const job = (over: Partial<ReminderJob> = {}): ReminderJob => ({
  trainingId: "t1",
  teamName: "EHC <Test>",
  date: "2030-01-15",
  startTime: "19:30",
  location: "Eishalle Nord",
  focus: "skating",
  playerId: "p1",
  firstName: "Anna",
  email: "anna@example.ch",
  ...over,
});

describe("Erinnerungen", () => {
  it("reminderDay ist morgen in Zürcher Zeit", () => {
    expect(reminderDay(new Date("2030-01-14T16:00:00Z"))).toBe("2030-01-15");
    // 23:30 UTC = 00:30 Zürich am nächsten Tag
    expect(reminderDay(new Date("2030-01-14T23:30:00Z"))).toBe("2030-01-16");
  });

  it("baut eine freundliche Nachricht mit Link und Abmeldehinweis, HTML ist escaped", () => {
    const mail = buildReminderEmail(job(), "https://app.example.ch");
    expect(mail.subject).toContain("19:30");
    expect(mail.text).toContain("Hoi Anna");
    expect(mail.text).toContain("https://app.example.ch/trainings");
    expect(mail.text).toContain("Eishalle Nord");
    expect(mail.text).toContain("/konto");
    expect(mail.html).toContain("EHC &lt;Test&gt;");
    expect(mail.html).not.toContain("<Test>");
    expect(mail.listUnsubscribe).toBe("<https://app.example.ch/konto>");
  });

  it("verschickt über den austauschbaren Sender, ohne Doppelte und nur bei offener Anmeldung", async () => {
    const outbox = new OutboxEmailSender();
    const now = new Date("2030-01-14T16:00:00Z");
    const run = await sendReminders(
      [job(), job({ playerId: "p2", email: "ANNA@example.ch" }), job({ trainingId: "t2", email: "ben@example.ch", firstName: "Ben" }), job({ trainingId: "t3", date: "2030-01-14", startTime: "17:00" })],
      outbox,
      { siteUrl: "https://app.example.ch", day: "2030-01-15", now },
    );
    expect(run).toMatchObject({ candidates: 4, sent: 2, skipped: 2, failed: 0, sender: "outbox", delivers: false });
    expect(outbox.sent.map((m) => m.to)).toEqual(["anna@example.ch", "ben@example.ch"]);
  });

  it("Probelauf verschickt nichts", async () => {
    const outbox = new OutboxEmailSender();
    const run = await sendReminders([job()], outbox, { siteUrl: "x", day: "2030-01-15", now: new Date("2030-01-14T16:00:00Z"), dryRun: true });
    expect(run.sent).toBe(0);
    expect(outbox.sent).toHaveLength(0);
  });

  it("Standard-Sender verschickt nie wirklich, Adressen im Log maskiert", () => {
    expect(getEmailSender().delivers).toBe(false);
    expect(getEmailSender("unbekannt").delivers).toBe(false);
    expect(maskEmail("anna@example.ch")).toBe("a***@example.ch");
  });
});
