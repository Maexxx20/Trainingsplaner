# Nächste Schritte

Stand nach Teil 2. Grob nach Nutzen sortiert.

## Vor dem ersten echten Team

1. **Echtes Supabase-Projekt aufsetzen** (bisher nur lokal getestet): Migrationen, Seed, Redirect-URL, eigener SMTP-Dienst für die Magic Links (der eingebaute Versand ist auf wenige Mails pro Stunde begrenzt). Danach einmal den ganzen Ablauf mit zwei echten Handys durchspielen.
2. **Hosting** (z. B. Vercel) mit `DATA_SOURCE=supabase` und HTTPS. Erst dann ist die App wirklich installierbar (PWA braucht HTTPS).
3. **KI-Vorschlag mit echtem Key ausprobieren** und ein paar Vorschläge beurteilen. Die Prüfregeln verhindern ungültige Pläne, aber ob die Vorschläge fachlich gut sind, muss ein Trainer sagen. Kosten pro Vorschlag im Auge behalten (Modell über `ANTHROPIC_MODEL` wählbar).
4. **Datenschutz:** Datenschutzerklärung und Impressum, Löschung eines Kontos auf Wunsch (heute nur über Supabase).

## Funktionen

5. **Benachrichtigungen:** Erinnerung an Spieler ohne Antwort (z. B. 24 Std. vorher) und Zusammenfassung an den Trainer nach Anmeldeschluss (Web-Push oder E-Mail über Supabase Edge Functions + Cron).
6. **Mehrere Teams pro Person** (z. B. Trainer der Junioren und Spieler bei den Senioren) mit Team-Umschalter.
7. **Beitrittsdatum** pro Spieler, damit die Statistik neue Spieler fair rechnet; Anwesenheit vom Trainer bestätigen lassen statt Anmeldung = Teilnahme.
8. **Eigene Übungen bearbeiten**, Übungen als Favorit markieren oder für das Team ausblenden.
9. **Plan teilen** mit Spielern (Lesezugriff) und als PDF.
10. **Echtzeit-Zähler** mit Supabase Realtime statt Neuladen alle 15 Sekunden.
11. **Planung über mehrere Trainings:** zuletzt verwendete Übungen seltener wählen, Schwerpunkte über einen Monat verteilen. Die KI kann dafür die letzten Pläne als Kontext bekommen.
12. **Skizzen zu Übungen** (einfache Eisfeld-Diagramme).

## Produkt

13. **Preise festlegen** (Platzhalter auf der Startseite). Naheliegend: ein Team gratis, KI-Vorschlag und mehrere Teams pro Club kostenpflichtig.
14. **Clubs** mit mehreren Teams und gemeinsamer Übungssammlung.
15. Mehrsprachigkeit (FR/IT/EN).

## Stripe anschliessen (Abo Pro)

Vorbereitet ist alles ausser dem Zahlungsanbieter selbst. So ist es gedacht:

1. **Konto und Produkt:** Stripe-Konto (Schweiz, CHF) anlegen, ein Produkt «Eistraining Pro» mit monatlichem und jährlichem Preis. Preis danach in `src/lib/plans.ts` bei `PLANS.pro.priceChfPerMonth` eintragen.
2. **Umgebungsvariablen (nur Vercel, nie ins Repo):** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO_MONTHLY`, `SUPABASE_SERVICE_ROLE_KEY` (nur für den Webhook, um `subscriptions` zu schreiben).
3. **Provider bauen:** `src/lib/billing.ts` enthält das Interface `BillingProvider`. Eine Datei `src/lib/billing-stripe.ts` implementiert:
   - `createCheckout`: Stripe Checkout Session (`mode: "subscription"`, `client_reference_id = userId`, `customer_email`), Rückkehr auf `/preise?erfolg=1`.
   - `createPortal`: Stripe Customer Portal für Zahlungsmittel und Kündigung.
   - `handleWebhook`: Signatur mit `STRIPE_WEBHOOK_SECRET` prüfen, dann bei `checkout.session.completed`, `customer.subscription.created|updated|deleted` und `invoice.payment_failed` die Zeile in `subscriptions` per Service-Schlüssel upserten (`plan`, `status`, `current_period_end`, `cancel_at_period_end`, `provider = 'stripe'`, `provider_customer_id`, `provider_subscription_id`). Idempotent über die Event-ID.
   - `getBillingProvider()` gibt den Stripe-Provider zurück, sobald `STRIPE_SECRET_KEY` gesetzt ist.
4. **Webhook-Adresse** in Stripe: `https://<domain>/api/billing/webhook` (Route existiert, antwortet heute mit 501).
5. **Oberfläche:** Auf `/preise` und in den Pro-Hinweisen einen Knopf «Auf Pro wechseln» (Server Action → `createCheckout` → Redirect) und auf der Team-Seite «Abo verwalten» (→ `createPortal`), nur wenn `billingEnabled()`.
6. **Regeln, die schon gelten:** Die App liest nur `subscriptions`. Ein Team erbt die Stufe seines Besitzers. Pro gilt bei `active`/`trialing` und bei `past_due` bis zum Periodenende (`effectivePlan`). Normale Konten können `subscriptions` nicht schreiben (RLS, getestet).
7. **Mehrere Teams pro Konto (Pro):** Grenze ist in `PLANS` und `canAddTeam()` vorbereitet. Es fehlt noch ein Team-Wechsler in der Kopfzeile und die Prüfung beim Anlegen eines weiteren Teams (heute kann ein Konto nur einem Team angehören).
8. **Rechtliches:** AGB/Abo-Bedingungen, Widerruf, MWST-Pflicht prüfen (ab CHF 100 000 Umsatz), Datenschutzerklärung um Stripe als Auftragsverarbeiter ergänzen.

Bis dahin: Pro manuell freischalten mit SQL im Supabase SQL Editor:

```sql
insert into subscriptions (user_id, plan, status, provider)
select id, 'pro', 'active', 'manual' from auth.users where email = 'trainer@beispiel.ch'
on conflict (user_id) do update set plan = 'pro', status = 'active', updated_at = now();
```

Oder für alle während der Testphase: `DEFAULT_PLAN=pro` in Vercel setzen.
