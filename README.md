# Eistraining – Trainingsplaner für Eishockeyclubs (MVP)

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

Dann http://localhost:3000 öffnen. Oben rechts wechselt man die **Demo-Rolle** (Trainer oder ein Spieler). Die Demo-Daten liegen im Speicher des Servers; ein Neustart setzt sie zurück.

## Was funktioniert

| Bereich | Seite | Inhalt |
| --- | --- | --- |
| Startseite | `/` | Erklärt die App, Einstieg je nach Rolle |
| Übungssammlung | `/uebungen` | 70 Übungen, Filter nach Fokus, Kategorie und Freitext |
| Spieler | `/trainings` | Kommende Trainings, Anmelden/Abmelden mit einem Tipp, Sperre nach Anmeldeschluss |
| Trainer | `/trainer` | Trainingsübersicht mit Zählern, neues Training erfassen |
| Trainer | `/trainer/trainings/[id]` | Live-Zähler "X Feldspieler, Y Goalies", Namenslisten, wer fehlt, Korrektur von Hand |
| Trainer | `/trainer/trainings/[id]/plan` | Plan generieren, neu generieren, Übungen tauschen/verschieben, Dauer anpassen, speichern, drucken, Bandenansicht |

## Befehle

```bash
npm run dev        # Entwicklungsserver
npm run build      # Produktions-Build
npm start          # Produktionsserver (nach build)
npm test           # Unit-Tests (Vitest)
npm run lint       # ESLint
npm run typecheck  # TypeScript
npm run seed:sql   # supabase/seed.sql aus data/exercises.ts erzeugen
```

## Struktur

```
data/exercises.ts              Übungssammlung (Seed, 70 Übungen)
src/lib/generator/             Trainingsgenerator (reine Funktionen + Tests)
src/lib/data/                  Datenschicht: Repository-Interface, Mock, Supabase
src/lib/time.ts                Zeitzonen und Anmeldeschluss
src/app/                       Seiten (Next.js App Router) und Server Actions
src/components/                UI-Komponenten
supabase/migrations/           Datenmodell inkl. Row Level Security
supabase/seed.sql              Übungen für Supabase (generiert)
supabase/demo-team.sql         Beispiel für Team und Spieler
```

## Supabase anschliessen

1. Projekt auf https://supabase.com anlegen.
2. Migration ausführen: Inhalt von `supabase/migrations/20261217000000_initial_schema.sql` im SQL Editor laufen lassen (oder `supabase db push` mit der Supabase CLI).
3. Übungen laden: `supabase/seed.sql` im SQL Editor ausführen.
4. Unter *Authentication > Users* einen Trainer und die Spieler anlegen (E-Mail + Passwort).
5. Team und Spieler anlegen: `supabase/demo-team.sql` anpassen (UUIDs der Benutzer) und ausführen.
6. `.env.local` setzen:
   ```
   DATA_SOURCE=supabase
   NEXT_PUBLIC_SUPABASE_URL=https://<projekt>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
   ```
7. `npm run dev` neu starten und unter `/login` anmelden.

Die Rechte setzt die Datenbank durch (RLS): Der Trainer (`teams.coach_id`) verwaltet sein Team, Spieler sehen ihr Team und ändern nur ihre eigene Anmeldung, und das nur bis 2 Stunden vor Beginn.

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
