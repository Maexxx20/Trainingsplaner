import { getBillingProvider } from "@/lib/billing";

// Webhook des Zahlungsanbieters (z. B. Stripe). Solange keiner eingerichtet ist: 501.
export async function POST(request: Request) {
  const provider = getBillingProvider();
  if (!provider) return Response.json({ ok: false, error: "Zahlungen sind noch nicht eingerichtet." }, { status: 501 });
  return provider.handleWebhook(request);
}
