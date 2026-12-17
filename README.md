# Eistraining – Trainingsplaner für Eishockeyclubs

Web-App für Amateur-Eishockeyclubs. Sie löst zwei Probleme:

1. **Wer kommt?** Spieler melden sich für ein Training an oder ab. Anmeldeschluss ist 2 Stunden vor Beginn. Danach steht fest, wie viele Feldspieler und Goalies dabei sind.
2. **Was trainieren wir?** Der Trainer wählt Eiszeit und Fokus, die App erstellt automatisch einen Trainingsplan, Übung für Übung mit Minuten, passend zur Anzahl Feldspieler und Goalies.

## Schnellstart (Demo-Modus, ohne Supabase)

Voraussetzung: Node.js 20.9 oder neuer.

```bash
npm install
cp .env.example .env.local   # DATA_SOURCE=mock ist voreingestellt
npm run dev
```

Dann http://localhost:3000 öffnen. Der Knopf **«▶ Live ausprobieren»** öffnet eine eigene Demo mit Beispielteam (ohne Anmeldung, wird nach 1 Std. Inaktivität verworfen). Oben rechts wechselt man die **Demo-Rolle** (Trainer, ein Spieler oder "Neue Person" zum Ausprobieren des Onboardings). Die Demo-Daten liegen im Speicher des Servers; ein Neustart setzt sie zurück.

## Was funktioniert

| Bereich | Seite | Inhalt |
| --- | --- | --- |
| Startseite | `/` | Landingpage, «Live ausprobieren» (Demo ohne Registrierung), Preise Gratis/Pro |
| Demo | `/demo` | Eigene Sandbox mit Beispielteam, Führung in 3 Schritten, zurücksetzbar |
| Onboarding | `/login`, `/start` | Anmeldung per Magic Link (Konto entsteht automatisch), Team erstellen oder mit Teamcode beitreten |
| Einladung | `/beitreten/CODE`, `/trainer/beitreten/CODE` | Spieler: Name + Feldspieler/Goalie, fertig. Zweiter Trainer mit eigenem Code |
| Übungen | `/uebungen` | 70 Übungen (26 mit Eisfeld-Skizze) + eigene Übungen des Teams, Filter nach Fokus, Kategorie, Freitext |
| Spieler | `/trainings` | Kommende Trainings, An-/Abmelden mit einem Tipp, Sperre nach Anmeldeschluss |
| Trainer | `/trainer` | Trainingsübersicht mit Zählern, Training erfassen, auch wöchentlich wiederkehrend |
| Trainer | `/trainer/team` | Einladungslink und Teamcode, Kader bearbeiten/entfernen, CSV-Import, Kalender-Abo, Trainer verwalten |
| Trainer | `/trainer/trainings/[id]` | Live-Zähler, Namenslisten, Korrektur von Hand, Training/Serie löschen |
| Trainer | `/trainer/trainings/[id]/plan` | Plan generieren (Regeln oder KI), tauschen/verschieben, Dauer anpassen, Vorlagen, speichern, drucken, Bandenansicht |
| Trainer | `/trainer/statistik` | Trainingsbeteiligung pro Spieler über 4/8/12 Wochen (Pro) |
| Geteilter Plan | `/plan/<token>` | Gespeicherter Plan nur lesen, z. B. für den Assistenztrainer |
| Kalender | `/kalender/<token>.ics` | Trainings als abonnierbarer Kalender pro Team |
| Konto | `/konto` | Eigene Daten herunterladen (JSON), Erinnerungen an/aus, Konto löschen |
| Rechtliches | `/datenschutz`, `/impressum`, `/preise` | Vorlagen (revDSG) mit markierten Platzhaltern, Preisstufen |
| Betrieb | `/status`, `/api/health`, `/api/cron/erinnerungen` | Prüfseite nach dem Deployment, täglicher Erinnerungs-Job (ohne Versand) |
| Offline | `/offline` | Zuletzt gespeicherter Plan, auch ohne Empfang (PWA) |

## Befehle

```bash
npm run dev        # Entwicklungsserver
npm run build      # Produktions-Build
npm start          # Produktionsserver (nach build)
npm test           # Unit-Tests (Vitest, keine echten API-Aufrufe)
npm run lint       # ESLint
npm run typecheck  # TypeScript
npm run seed:sql   # supabase/seed.sql aus data/exercises.ts erzeugen
npm run supabase:demo  # lokale Supabase mit Demo-Konten füllen
npm run e2e        # End-to-End-Tests (Playwright, Mock-Modus, Desktop + 375 px)
npm run check:secrets  # nach dem Build: keine Geheimnisse im Client-Bundle
npm run check:deploy -- https://deine-adresse   # Deployment prüfen
npx supabase test db   # Datenbank- und RLS-Tests (pgTAP), braucht laufende lokale Supabase
```

## Tests im Überblick

- **216 Unit-Tests** (`npm test`): Generator, Zeitlogik, Anmeldungen, KI-Route mit gemockter API, CSV-Import, ICS, Abo-Grenzen, Validierung, Rate-Limits, Erinnerungen, Mehrsprachigkeit, Skizzen.
- **127 Datenbank-Tests** (`npx supabase test db`): RLS mit zwei Teams, Onboarding, Vorlagen, Kalender/Teilen, Abo, Konto löschen/Export, Rate-Limits, Erinnerungen.
- **62 End-to-End-Tests** (`npm run e2e`, je auf Desktop und 375 px): Trainer erstellt Team, Spieler tritt per Code bei und meldet sich an, Plan erstellen und speichern, Demo-Modus, CSV/Kalender/Teilen, Pro-Hinweise, Konto, Sprache, Barrierefreiheit (axe, WCAG 2.1 AA, Tastatur).
- **CI** (`.github/workflows/ci.yml`) bei jedem Push: Lint, Typecheck, Unit-Tests, Build, Secret-Check, E2E und Datenbank-Tests mit Supabase CLI.

## Struktur

```
data/exercises.ts              Übungssammlung (Seed, 70 Übungen)
data/diagrams.ts               Eisfeld-Skizzen (Koordinaten), gezeichnet von src/components/rink-diagram.tsx
src/i18n/                      Wörterbücher (de vollständig, fr als Struktur)
src/lib/plans.ts, billing.ts   Abo-Stufen Gratis/Pro, Anschlussstelle für Stripe
src/lib/reminders.ts, email/   E-Mail-Erinnerung mit austauschbarem Versanddienst (heute ohne Versand)
src/lib/legal.ts               Angaben für Datenschutz/Impressum (Platzhalter)
e2e/                           Playwright-Tests
src/lib/generator/             Trainingsgenerator: Regeln (generate-plan.ts) und KI (claude.ts), mit Tests
src/lib/ai.ts                  Liest ANTHROPIC_API_KEY (nur Server)
src/lib/data/                  Datenschicht: Repository-Interface, Mock, Supabase
src/lib/stats.ts, templates.ts, exercise-input.ts   Statistik, Vorlagen, eigene Übungen
src/lib/time.ts                Zeitzonen und Anmeldeschluss
src/app/                       Seiten (Next.js App Router), Server Actions, /api/plan-vorschlag
src/components/                UI-Komponenten
public/sw.js, src/app/manifest.ts   PWA
supabase/migrations/           Datenmodell inkl. Row Level Security
supabase/tests/                pgTAP-Tests
supabase/seed.sql              Übungen für Supabase (generiert)
```

## Supabase anschliessen (eigenes Projekt)

1. Projekt auf https://supabase.com anlegen.
2. Migrationen ausführen: mit der Supabase CLI `npx supabase link --project-ref <ref>` und `npx supabase db push`, oder alle Dateien aus `supabase/migrations/` der Reihe nach im SQL Editor.
3. Übungen laden: `supabase/seed.sql` im SQL Editor ausführen.
4. Unter *Authentication > URL Configuration* die Site URL und die Redirect-URL `https://<deine-domain>/auth/callback` eintragen.
5. `.env.local` (lokal) bzw. Umgebungsvariablen beim Hoster setzen:
   ```
   DATA_SOURCE=supabase
   NEXT_PUBLIC_SUPABASE_URL=https://<projekt>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
   # optional: ANTHROPIC_API_KEY=<key> für den KI-Vorschlag
   ```
6. App starten, unter `/login` die eigene E-Mail eingeben, Link öffnen, Team erstellen, Einladungslink in den Team-Chat stellen.

Die Rechte setzt die Datenbank durch (RLS): Trainer verwalten nur ihr Team, Spieler sehen nur ihr Team und ändern nur ihre eigene Anmeldung, und das nur bis 2 Stunden vor Beginn. Für echte E-Mails braucht Supabase einen eigenen SMTP-Dienst (der eingebaute ist stark limitiert).

## Supabase lokal (empfohlen zum Ausprobieren)

Voraussetzung: Docker läuft.

```bash
npx supabase start          # startet Postgres, Auth, REST und Mailpit; wendet Migrationen + seed.sql an
npx supabase status         # zeigt API-URL und anon key
npm run supabase:demo       # legt 2 Demo-Teams mit Trainern und Spielern an
```

`.env.local`:

```
DATA_SOURCE=supabase
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY aus supabase status>
```

E-Mails (z. B. Magic Links) landen lokal in Mailpit: http://127.0.0.1:54324

## RLS-Tests ausführen

Die Row-Level-Security-Tests liegen in `supabase/tests/` (pgTAP) und prüfen mit zwei Teams und den Rollen Trainer/Spieler, dass niemand fremde Daten sieht oder ändert und Spieler nur ihre eigene Anmeldung bis zum Anmeldeschluss setzen.

```bash
npx supabase start   # falls noch nicht gestartet
npx supabase test db
```

Erwartete Ausgabe am Schluss: `Result: PASS`. Die Tests laufen in einer Transaktion und hinterlassen keine Daten.

## KI-Vorschlag (optional)

Mit einem Anthropic-API-Key schlägt die App Pläne über die Claude API vor. Der Trainer kann dazu eine kurze Notiz mitgeben ("Match am Wochenende, eher locker").

```bash
# in .env.local (wird nicht eingecheckt)
ANTHROPIC_API_KEY=dein-key      # Key aus der Claude Console
# ANTHROPIC_MODEL=claude-opus-5-5   # optional
```

Ohne Key ist der Knopf ausgeblendet. Die KI wählt nur Übungen aus der eigenen Sammlung, jede Antwort wird mit den Planregeln geprüft. Ist sie ungültig oder antwortet die KI nicht, erstellt die App automatisch einen regelbasierten Plan. Die Tests (`npm test`) machen keine echten API-Aufrufe.

## Auf dem Handy installieren

Die App ist eine PWA. Im Produktionsbuild (`npm run build && npm start`, bzw. auf dem Server) lässt sie sich installieren: Android/Chrome "App installieren", iPhone/Safari "Teilen → Zum Home-Bildschirm". Der zuletzt gespeicherte oder geöffnete Plan ist auf dem Gerät unter `/offline` auch ohne Empfang lesbar; ohne Netz landet jeder Seitenaufruf dort.

## Weitere Dokumente

- `DECISIONS.md` – getroffene Entscheidungen und Annahmen
- `NEXT_STEPS.md` – sinnvolle nächste Schritte
- `DEPLOY.md` – Schritt-für-Schritt-Anleitung für Supabase Cloud und Vercel
- `ZUSAMMENFASSUNG.md` – was in Teil 3 neu ist, was getestet ist und was nur du machen kannst
