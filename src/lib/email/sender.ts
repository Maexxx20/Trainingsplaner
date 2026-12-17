// Austauschbarer E-Mail-Versand. Heute gibt es bewusst KEINEN echten Versand:
// - "console": schreibt nur eine Zeile ins Server-Log (Empfänger maskiert) – Standard
// - "outbox":  sammelt Nachrichten im Speicher (Tests, Vorschau)
// Einen echten Dienst (z. B. Resend, Postmark, Brevo) anschliessen: neue Klasse, die EmailSender
// implementiert, und in getEmailSender() per EMAIL_PROVIDER auswählen. Siehe NEXT_STEPS.md.

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Für Abmelde-Links in Mailprogrammen (RFC 8058) */
  listUnsubscribe?: string;
}

export interface SendResult {
  ok: boolean;
  id?: string;
  error?: string;
}

export interface EmailSender {
  readonly name: string;
  /** true = es wird wirklich etwas verschickt */
  readonly delivers: boolean;
  send(message: EmailMessage): Promise<SendResult>;
}

export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return "***";
  return `${user.slice(0, 1)}***@${domain}`;
}

export class ConsoleEmailSender implements EmailSender {
  readonly name = "console";
  readonly delivers = false;
  async send(message: EmailMessage): Promise<SendResult> {
    console.info(`[E-Mail, nicht verschickt] an ${maskEmail(message.to)}: ${message.subject}`);
    return { ok: true, id: `console-${Date.now().toString(36)}` };
  }
}

export class OutboxEmailSender implements EmailSender {
  readonly name = "outbox";
  readonly delivers = false;
  readonly sent: EmailMessage[] = [];
  async send(message: EmailMessage): Promise<SendResult> {
    this.sent.push(message);
    return { ok: true, id: `outbox-${this.sent.length}` };
  }
}

export function getEmailSender(provider = process.env.EMAIL_PROVIDER?.trim() || "console"): EmailSender {
  switch (provider) {
    case "outbox":
      return new OutboxEmailSender();
    case "console":
      return new ConsoleEmailSender();
    default:
      // Unbekannter Dienst: lieber nichts verschicken als abstürzen
      console.warn(`EMAIL_PROVIDER="${provider}" ist (noch) nicht eingebaut. Es wird nichts verschickt.`);
      return new ConsoleEmailSender();
  }
}
