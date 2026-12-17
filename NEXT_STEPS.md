# Nächste Schritte

Stand nach Teil 3 (bereit für ein erstes echtes Team). Grob nach Nutzen sortiert.

## Vor dem ersten echten Team (nur Mäx)

1. **Supabase-Cloud und Vercel** nach `DEPLOY.md` einrichten, `/status` muss «Alles bereit» zeigen.
2. **Eigener SMTP-Dienst** für die Login-Mails (DEPLOY.md Schritt 4.3).
3. **Rechtstexte** in `src/lib/legal.ts` ausfüllen und prüfen lassen (DEPLOY.md Schritt 9).
4. Einmal mit zwei echten Handys durchspielen: Team erstellen, Beitritt per Link, Anmelden, Plan erstellen, Kalender-Abo.
5. Optional: `ANTHROPIC_API_KEY` setzen und ein paar KI-Vorschläge fachlich beurteilen.

## Technisch, sobald mehr als ein Team die App nutzt

6. **Gemeinsamer Speicher für Demo-Sandboxen und Rate-Limits** (z. B. Upstash Redis / Vercel KV). Heute liegen beide im
   Speicher einer Server-Instanz: auf Vercel kann eine Demo bei einem Kaltstart zurückgesetzt werden, und das
   Rate-Limit im Speicher gilt pro Instanz (die Datenbank-Limits beim Beitritt gelten trotzdem überall).
7. **Fehler-Monitoring** (z. B. Sentry) und Vercel Analytics ohne Cookies.
8. **Backups**: Supabase Gratis-Stufe hat keine Point-in-Time-Recovery. Ab dem ersten zahlenden Club Pro-Stufe von Supabase.
9. Demo-Modus: Kalender-Abo und geteilte Pläne lesen heute den globalen Datenbestand statt der persönlichen Sandbox.

## E-Mail-Versand (Erinnerungen)

Vorbereitet: `src/lib/reminders.ts` (wer, Text), `src/lib/email/sender.ts` (austauschbarer Versand), Route
`/api/cron/erinnerungen`, Cron in `vercel.json`, Abmelden unter «Konto».

1. Dienst wählen (z. B. Resend, Postmark oder Brevo; für Schweizer Daten ggf. einen Anbieter mit Servern in der EU/CH).
   Absender-Domain verifizieren (SPF, DKIM).
2. Klasse `ResendEmailSender implements EmailSender` (o. ä.) mit `fetch` auf die API des Dienstes, Schlüssel aus einer
   Server-Variable (z. B. `RESEND_API_KEY`), `delivers = true`. In `getEmailSender()` bei `EMAIL_PROVIDER=resend` zurückgeben.
3. In Vercel `EMAIL_PROVIDER`, den Schlüssel des Dienstes, `CRON_SECRET` und `SUPABASE_SERVICE_ROLE_KEY` setzen.
4. Testlauf ohne Versand: `curl -H "Authorization: Bearer $CRON_SECRET" "https://<domain>/api/cron/erinnerungen?probe=1"`.
5. Datenschutzerklärung um den Versanddienst ergänzen (`src/lib/legal.ts`).
6. Danach sinnvoll: Zusammenfassung an den Trainer nach Anmeldeschluss, Web-Push als Alternative zur Mail.

## Mehrsprachigkeit

10. Seiten nach und nach auf das Wörterbuch umstellen (`src/i18n/messages/de.ts`), zuerst Spieler-Seiten
    (`/trainings`, `/beitreten`), weil Spieler am ehesten nur Französisch sprechen.
11. Französische Texte von einer französischsprachigen Person prüfen und ergänzen lassen, danach Übungen übersetzen
    (Name und Beschreibung pro Sprache in `data/exercises.ts`).
12. Für die Landingpage eigene Sprach-URLs (`/fr`), damit Suchmaschinen sie finden.

## Funktionen

13. **Mehrere Teams pro Person** mit Team-Umschalter (Grenze für Pro ist vorbereitet).
14. **Beitrittsdatum** pro Spieler, damit die Statistik neue Spieler fair rechnet; Anwesenheit vom Trainer bestätigen lassen.
15. **Eigene Übungen bearbeiten** und mit eigener Skizze versehen (die Skizzen sind Daten, ein einfacher Editor ist möglich).
16. **Echtzeit-Zähler** mit Supabase Realtime statt Neuladen alle 15 Sekunden.
17. **Planung über mehrere Trainings:** zuletzt verwendete Übungen seltener wählen, Schwerpunkte über einen Monat verteilen.

## Produkt

18. **Preis für Pro festlegen** (`src/lib/plans.ts`) und Stripe anschliessen (unten).
19. **Clubs** mit mehreren Teams und gemeinsamer Übungssammlung.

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
