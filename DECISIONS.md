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
