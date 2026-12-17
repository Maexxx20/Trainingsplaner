import "server-only";
import type { PlanId } from "./plans";

// Anschlussstelle für Zahlungen (Phase 5). Heute ist KEIN Zahlungsanbieter eingebaut.
// Wie Stripe hier angeschlossen wird, steht in NEXT_STEPS.md («Stripe anschliessen»).
//
// Ablauf später:
//  1. «Auf Pro wechseln» ruft createCheckout() auf und leitet zur Bezahlseite des Anbieters.
//  2. Der Anbieter meldet Zahlungen per Webhook an /api/billing/webhook.
//  3. Der Webhook prüft die Signatur und schreibt den Stand in die Tabelle `subscriptions`
//     (mit dem Service-Schlüssel, nur serverseitig). Die App liest nur `subscriptions`.

export interface BillingProvider {
  readonly name: string;
  /** Link zur Bezahlseite für den Wechsel auf `plan` */
  createCheckout(input: { userId: string; email: string | null; plan: PlanId; returnUrl: string }): Promise<{ url: string }>;
  /** Link zur Abo-Verwaltung (Zahlungsmittel, Kündigung) */
  createPortal(input: { userId: string; returnUrl: string }): Promise<{ url: string }>;
  /** Verarbeitet einen Webhook. Muss die Signatur prüfen und darf nur dann `subscriptions` ändern. */
  handleWebhook(request: Request): Promise<Response>;
}

/** Aktiver Zahlungsanbieter oder null, solange keiner eingerichtet ist. */
export function getBillingProvider(): BillingProvider | null {
  // Später z. B.: if (process.env.STRIPE_SECRET_KEY) return createStripeProvider();
  return null;
}

export function billingEnabled(): boolean {
  return getBillingProvider() !== null;
}
