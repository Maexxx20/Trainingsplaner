# Zusammenfassung Teil 3: Bereit für echte Nutzer

Alles ist auf `main` und läuft ohne Zugangsdaten mit Platzhaltern. Es wurden keine Konten angelegt und keine Schlüssel eingetragen.

## Was neu ist

- **Deployment:** `DEPLOY.md` Schritt für Schritt (Supabase, Migrationen, Magic Link, Vercel, alle Variablen mit Fundort). Prüfseite `/status` und `npm run check:deploy` mit klaren Meldungen statt Absturz. Demo-Team-Skript `supabase/cloud-demo-seed.sql` für die Cloud.
- **CI:** GitHub Actions mit Lint, Typecheck, Unit-Tests, Build, Secret-Check, Playwright und Datenbank-Tests (Supabase CLI im Runner).
- **«▶ Live ausprobieren»:** Jeder Besucher bekommt ohne Registrierung ein eigenes Beispielteam mit Spielern, Anmeldungen und Trainings, eine Führung in drei Schritten und einen Knopf zum Zurücksetzen. Nichts davon landet in der Datenbank.
- **Umstieg:** Spielerliste per CSV mit Vorschau und Fehlern pro Zeile, Kalender-Abo (ICS) pro Team, teilbarer Nur-Lese-Link zum Plan.
- **Abo vorbereitet:** Gratis und Pro als zentrale Feature-Flags (`src/lib/plans.ts`), Abo-Tabelle, freundliche Pro-Hinweise, Seite `/preise`. Stripe ist nicht eingebaut, nur beschrieben (NEXT_STEPS.md).
- **Vertrauen:** Datenschutzerklärung und Impressum als revDSG-Vorlagen mit gelben Platzhaltern, Konto löschen und Daten exportieren für Spieler und Trainer, serverseitige Validierung, Rate-Limits (KI, Teamcode, Magic Link), Prüfung auf Geheimnisse im Client.
- **Extras:** E-Mail-Erinnerung «Training morgen» mit austauschbarem Versanddienst (heute ohne Versand, abbestellbar), Mehrsprachigkeit (Deutsch vollständig, Französisch als Struktur mit Umschalter), Eisfeld-Skizzen für 26 Übungen.

## Was getestet ist

- 216 Unit-Tests, 127 Datenbank-Tests (pgTAP), 62 End-to-End-Tests (Desktop und 375 px), alle grün. Lint, Typecheck, Build und Secret-Check grün.
- Barrierefreiheit mit axe (WCAG 2.1 AA) auf allen Hauptseiten, Bedienung nur mit Tastatur, Kontraste nachgebessert.
- Zusätzlich gegen eine lokale Supabase (Docker) durchgespielt: Demo-Modus lässt die Datenbank unberührt, CSV-Import, Kalender, Teilen, Abo-Stufen, Datenexport, Konto löschen (inkl. Login-Konto), Erinnerungs-Job mit Service-Schlüssel.
- **Nicht getestet** (keine Zugangsdaten): Supabase Cloud, Vercel, echter Mailversand, echte Claude API, echte Handys.

## Was nur du machen kannst

1. **Supabase-Projekt** anlegen (Region Zürich oder Frankfurt), Migrationen und `seed.sql` einspielen (DEPLOY.md Schritte 1–2).
2. **Vercel-Projekt** mit dem Repository verbinden und Variablen eintragen: `DATA_SOURCE=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL` (Schritt 3).
3. **Magic Link:** Site URL und Redirect-URL in Supabase setzen und einen **eigenen SMTP-Dienst** für die Login-Mails eintragen (Schritt 4).
4. `/status` öffnen, bis «Alles bereit» steht (Schritt 5). Optional Demo-Team mit deiner E-Mail einspielen (Schritt 6).
5. **Rechtstexte:** Angaben in `src/lib/legal.ts` ausfüllen und Datenschutzerklärung/Impressum von einer Fachperson prüfen lassen (Schritt 9).
6. Optional: `ANTHROPIC_API_KEY` mit Ausgabenlimit für den KI-Vorschlag, `DEFAULT_PLAN=pro` für die Testphase.
7. Später: Versanddienst für Erinnerungen wählen, Stripe-Konto und Pro-Preis, französische Texte prüfen lassen (NEXT_STEPS.md).
