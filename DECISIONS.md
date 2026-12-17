# Entscheidungen und Annahmen

Dieses Dokument hält fest, welche Entscheidungen ich ohne Rückfrage getroffen habe, damit du sie später prüfen kannst.

## Phase 1 – Grundgerüst

- **Next.js 16** (aktuelle Version von `create-next-app`, App Router, TypeScript, Tailwind 4). Die Voreinstellungen `cacheComponents` und `partialPrefetching` habe ich gelassen. Seiten, die Daten lesen, warten deshalb mit `await connection()` innerhalb einer `<Suspense>`-Grenze auf die Anfrage, damit nichts beim Build statisch eingefroren wird.
- **Trainer-Zuordnung:** Ein Team hat genau einen Trainer (`teams.coach_id`). Mehrere Trainer pro Team wären eine eigene Tabelle `team_coaches` (siehe NEXT_STEPS).
- **Spieler-Konto:** `players.user_id` verknüpft einen Spieler mit einem Supabase-Auth-Benutzer. Spieler ohne Konto kann der Trainer trotzdem führen und für sie An-/Abmeldungen setzen.
- **Datum und Zeit:** Trainings speichern `training_date` + `start_time` in der lokalen Zeit des Teams (`teams.timezone`, Standard `Europe/Zurich`). Der Anmeldeschluss wird daraus berechnet (`attendance_open()` in SQL, `isRegistrationOpen()` in TypeScript).
- **Anmeldeschluss in der Datenbank erzwungen:** Die RLS-Policies erlauben Spielern Insert/Update ihrer Anmeldung nur, solange `now() < Beginn - 2h`. Der Trainer darf auch danach noch korrigieren (z. B. kurzfristige Absage per Telefon).
- **Ein Plan pro Training** (`training_plans.training_id unique`). Speichern überschreibt den bisherigen Plan.
- **Übungen** haben eine Text-ID (Slug, z. B. `wu-kantenarbeit`), damit die Seed-Daten in Code und Datenbank dieselben IDs haben. `team_id = null` heisst globale Übung.
- Status einer Anmeldung ist nur `yes`/`no`. "Noch nicht gemeldet" = kein Eintrag.

## Phase 2 – Übungssammlung

- **70 Übungen** in `data/exercises.ts` (10 Aufwärmen, 42 Hauptteil, 12 Spielformen, 6 Abschluss/Cooldown), alle Beschreibungen selbst formuliert. `npm run seed:sql` erzeugt daraus `supabase/seed.sql`, damit Code und Datenbank dieselbe Sammlung haben.
- **Spieleranzahl** meint Feldspieler. `maxPlayers` ist die Zahl, bei der die Übung noch sinnvoll läuft, bei grossen Gruppen mit Rotation oder auf beiden Seiten parallel. Viele Linien- und Stationsübungen haben deshalb `maxPlayers = 30`.
- **Goalies** heisst "mindestens benötigt". Sind mehr Goalies da, machen sie trotzdem mit (z. B. im Wechsel).
- Einige Übungen funktionieren "mit oder ohne Goalie" (z. B. Weave, Small-Area-Game auf kleine Tore). Diese sind mit `goalies = 0` erfasst, damit sie auch ohne Goalie verfügbar sind.
- Der Fokus "Gemischt" ist kein Tag an einer Übung, sondern eine Einstellung beim Generieren.
- Die Übersichtsseite filtert im Browser (Fokus, Kategorie, Freitextsuche). Bei 70 Übungen ist das schneller und einfacher als serverseitige Filter.
