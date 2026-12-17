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

Hinweis: Der Supabase-Pfad ist gegen die Typen und das Schema geschrieben, aber noch nicht gegen ein echtes Supabase-Projekt getestet (siehe `DECISIONS.md`).

## Weitere Dokumente

- `DECISIONS.md` – getroffene Entscheidungen und Annahmen
- `NEXT_STEPS.md` – sinnvolle nächste Schritte
