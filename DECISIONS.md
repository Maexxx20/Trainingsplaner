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

## Phase 3 – Trainingsgenerator

Code: `src/lib/generator/generate-plan.ts` (reine Funktionen), Tests: `generate-plan.test.ts`.

**Ablauf von `generatePlan({ fieldPlayers, goalies, iceTimeMinutes, focus, exercises, seed })`:**

1. Eingaben prüfen (mind. 1 Feldspieler, Eiszeit 15–180 Min.). Fehler kommen als `{ ok: false, code, error }` mit verständlichem deutschem Text zurück, nie als Exception.
2. Nur Übungen behalten, bei denen `minPlayers ≤ Feldspieler ≤ maxPlayers` und `Goalies ≥ benötigte Goalies`.
3. Eine Aufwärmübung wählen, eine Spielform für den Schluss und ab **50 Minuten** Eiszeit zusätzlich einen kurzen Cooldown. Gibt es keine passende Spielform (z. B. 1 Feldspieler), endet der Plan mit dem Cooldown.
4. Hauptteil auffüllen, bis die Wunschdauern (Mitte zwischen min und max) ungefähr die Eiszeit ergeben, notfalls weiter, bis die Maximaldauern reichen.
   - **Fokus-Gewichtung:** Die erste Hauptübung kommt immer aus dem Fokus, danach jede weitere mit 75 % Wahrscheinlichkeit. Bei "Gemischt" werden Übungen bevorzugt, deren Tags noch nicht vorkommen.
   - Sind Goalies da, werden Übungen mit Goalie leicht bevorzugt, damit die Goalies nicht herumstehen.
   - Höchstens die Hälfte der Hauptübungen hat Intensität 3.
5. Reihenfolge des Hauptteils per Backtracking so wählen, dass nie drei Übungen mit Intensität 3 aufeinander folgen (inkl. Aufwärmen und Spielform). Klappt das nicht, wird eine harte Übung gegen eine leichtere getauscht.
6. Dauern auf die Eiszeit verteilen: Start bei den Wunschdauern, dann minutenweise ausgleichen (zuerst Hauptteil, dann Schluss, dann Aufwärmen; Cooldown bleibt möglichst kurz). Alle Dauern bleiben innerhalb min/max, die Summe stimmt exakt.
7. Hinweise (`warnings`) statt Fehler für Dinge wie "kein Goalie", "sehr kleine/grosse Gruppe", "Goalie-Fokus ohne Goalie → gemischt".

**Weitere Entscheidungen:**

- **Zufall mit Seed** (mulberry32). Der Plan speichert den Seed, "Neu generieren" nimmt einen neuen. Gleicher Seed + gleiche Eingaben = gleicher Plan, was Tests und Fehlersuche einfach macht.
- **Übungs-Familien:** Ein optionales Feld `family` verhindert, dass sehr ähnliche Übungen (z. B. drei Penalty-Varianten) im selben Plan landen.
- **Bearbeiten:** `replacementOptions`, `replaceItem`, `moveItem`, `adjustDuration` und `validatePlan` sind ebenfalls reine Funktionen. Beim Tauschen behält die neue Übung möglichst die alte Dauer, die anderen gleichen aus. Manuelles Verschieben ist frei erlaubt, `validatePlan` zeigt dann Hinweise (z. B. "Training beginnt nicht mit dem Aufwärmen") statt es zu verbieten.
- Der Generator läuft im Browser (die Übungen werden mitgeschickt). Das macht "Neu generieren" und Tauschen sofort, ohne Server-Roundtrip. Gespeichert wird über eine Server Action, die Summe und Übungs-IDs nochmals prüft.

### KI-Generator (Schnittstelle; umgesetzt in Teil 2 / Phase 3)

`src/lib/generator/types.ts` definiert:

```ts
interface PlanGenerator {
  id: string;
  label: string;
  generate(input: GeneratorInput): Promise<GeneratorResult>;
}
```

Der regelbasierte Generator ist `ruleBasedGenerator`, registriert in `generators` (`src/lib/generator/index.ts`). So ist eine KI-Variante gedacht:

1. Neue Datei `src/lib/generator/claude-generator.ts`, die `PlanGenerator` implementiert und **nur auf dem Server** läuft (Server Action oder Route Handler, API-Key aus `ANTHROPIC_API_KEY`, nie im Browser).
2. Der Prompt bekommt Eiszeit, Fokus, Anzahl Feldspieler/Goalies und **nur die bereits gefilterten, passenden Übungen** (ID, Name, Kategorie, Fokus, Dauer min/max, Intensität). Die KI wählt und ordnet Übungen aus dieser Liste und darf keine neuen erfinden.
3. Antwort als strukturiertes JSON (Tool Use / JSON-Schema): `[{ exerciseId, durationMinutes, reason }]`.
4. Die Antwort wird **immer** mit `validatePlan` geprüft und die Dauern mit `fitDurations` korrigiert. Ist sie ungültig, fällt die App auf `ruleBasedGenerator` zurück. Die Regeln bleiben damit an einer Stelle.
5. Mehrwert der KI: Begründungen pro Übung, Berücksichtigung von Freitext ("letztes Spiel viele Gegentore in Unterzahl"), Saisonplanung über mehrere Trainings.

## Phase 4 – An- und Abmeldung

- **Demo-Rollen statt Login im Mock-Modus:** Oben rechts wählt man "Trainer" oder einen Spieler (Cookie `demo_viewer`). Im Supabase-Modus gibt es stattdessen eine echte Anmeldung (E-Mail + Passwort, `/login`).
- **Spieleransicht** (`/trainings`): kommende Trainings mit zwei grossen Knöpfen (Anmelden/Abmelden). Nach dem Anmeldeschluss werden die Knöpfe durch einen Statustext ersetzt. Die Sperre gilt zusätzlich auf dem Server (Mock-Repository und RLS in Supabase).
- **Trainersicht** (`/trainer/trainings/[id]`): grosser Zähler "X Feldspieler, Y Goalies angemeldet", Listen für angemeldet / noch nicht gemeldet / abgemeldet. "Live" heisst hier: Die Seite lädt sich alle 15 Sekunden neu, solange sie sichtbar ist. Supabase Realtime wäre der nächste Schritt, ist für ein MVP aber unnötig.
- **Trainer darf korrigieren:** Unter "Anmeldungen von Hand korrigieren" kann der Trainer jeden Spieler an- oder abmelden, auch nach dem Anmeldeschluss.
- Vergangene Trainings (bis 14 Tage zurück) erscheinen in einer kompakten Liste. Ein Training gilt als vergangen, wenn Beginn + Eiszeit vorbei sind.
- Der Mock speichert im Server-Prozess. Ein Neustart von `npm run dev` setzt die Demo-Daten zurück. Die Demo-Trainings liegen relativ zu "heute", damit immer eines kurz vor Beginn (gesperrt) und mehrere offene da sind.

## Phase 5 – Trainerseite für den Plan

- Seite `/trainer/trainings/[id]/plan`. Feldspieler und Goalies sind mit den Anmeldungen vorbelegt, lassen sich aber von Hand überschreiben (z. B. "zwei kommen sicher noch"). Ein Hinweis zeigt, wenn die Zahlen von den Anmeldungen abweichen.
- **Zeitleiste:** pro Übung Minute von–bis, echte Uhrzeit (aus der Startzeit), Dauer, Kategorie, Intensität, Beschreibung, Eisfläche.
- **Bearbeiten:** ↑/↓ verschiebt, −/+ ändert die Dauer um eine Minute (die anderen gleichen aus), "Übung tauschen" zeigt passende Alternativen (Fokus-Übungen zuerst). Hinweise erscheinen, wenn der Plan durch Bearbeiten eine Regel verletzt.
- **Bandenansicht:** blendet alle Bedienelemente aus und vergrössert die Schrift, gedacht fürs Handy an der Bande. **Drucken** nutzt `window.print()` mit eigenem Druck-CSS (Navigation und Knöpfe werden ausgeblendet, Karten nicht über Seiten umbrochen).
- Speichern überschreibt den bisherigen Plan des Trainings. Die Server Action prüft Rolle, Summe der Minuten und Übungs-IDs.

## Phase 6 – Abschluss

- Build, Lint, TypeScript und alle Unit-Tests sind grün. Im Mock-Modus habe ich die App mit einem Headless-Browser durchgeklickt (Desktop und Handy-Breite): Rollenwechsel, Training erfassen, Anmelden/Abmelden, Sperre nach Anmeldeschluss, Plan erstellen, neu generieren, Fehlermeldung bei 0 Spielern, 4 Spieler/0 Goalies/30 Min., verschieben, speichern, neu laden, Druckansicht, 404.
- **Supabase nicht live getestet:** Es gab keine Zugangsdaten. Der Code ist gegen Schema und Typen geschrieben; das ist der erste Punkt in `NEXT_STEPS.md`.
- Startseite erklärt die App kurz. Login (`/login`) und Session-Erneuerung (`src/proxy.ts`) sind nur im Supabase-Modus aktiv.

## Annahmen zum Prüfen

1. Anmeldeschluss 2 Std. gilt für Spieler; der **Trainer darf danach noch ändern**.
2. Ein Team hat **einen** Trainer.
3. **Ein Plan pro Training**, Speichern überschreibt.
4. Der Plan richtet sich nach den angemeldeten Zahlen, der Trainer darf sie aber **überschreiben**.
5. **Cooldown ab 50 Minuten** Eiszeit; darunter endet das Training mit der Spielform.
6. Fokus-Anteil im Hauptteil: erste Übung immer, danach **75 %**.
7. Eiszeit zwischen **15 und 180 Minuten**.
8. Spieleranzahl einer Übung = Feldspieler; Goalies separat und "mindestens".
9. Zeitzone **Europe/Zurich** als Standard pro Team.
10. Die Spieler- und Übungsnamen im Mock sind erfunden ("EHC Demo").
11. Das Repository liegt nur lokal (bzw. als Archiv), weil ich aus dieser Umgebung kein neues GitHub-Repository anlegen durfte.

---

# Teil 2

## Phase 1 – Supabase-Modus absichern

- Docker liess sich in der Arbeitsumgebung starten. Die lokale Supabase lief mit `npx supabase start` (Supabase CLI als Dev-Dependency, Version 3.x). Ich habe Dienste weggelassen, die die App nicht braucht (Storage, Realtime, Studio, Edge Functions, Logs). Die Konfiguration liegt in `supabase/config.jsonc`, die Redirect-URLs sind für `localhost:3000` und `127.0.0.1:3000` freigegeben.
- **RLS-Tests:** `supabase/tests/rls.test.sql` mit pgTAP, ausgeführt mit `npx supabase test db`. Zwei Teams, je Trainer und Spieler, dazu ein Spieler ohne Konto. Geprüft werden: Anonym sieht nichts. Spieler sehen nur das eigene Team und ändern nur die eigene Anmeldung, nach Anmeldeschluss gar nichts mehr. Spieler legen keine Trainings an und ändern keine Spieler oder Pläne. Trainer verwalten nur das eigene Team, dürfen nach Anmeldeschluss korrigieren und ändern keine globalen Übungen. Alle Tests sind grün.
- **Durchgeklickt im Supabase-Modus** (Headless-Browser): Login als Trainer A und Spieler A, Anmeldung durch den Spieler, die beim Trainer erscheint. Plan erstellen, speichern und neu laden. Spieler B und Trainer B kommen nicht an das Training von Team A (Hinweis bzw. 404).
- `npm run supabase:demo` legt lokal Demo-Konten an. Das Skript bricht ab, wenn die URL nicht lokal ist, damit es nie gegen ein echtes Projekt läuft.

## Phase 2 – Onboarding für echte Teams

- **Anmeldung per Magic Link** (`signInWithOtp`, Konto wird beim ersten Link automatisch angelegt). Der Link führt über `/auth/callback` (PKCE-Code gegen Session tauschen) an das Ziel zurück, z. B. direkt auf die Beitrittsseite. Passwort-Login bleibt als ausklappbare Alternative, vor allem für Demo-Konten.
- **Nach dem Login ohne Team** landet man auf `/start`: links "Ich bin Trainer" (Team erstellen), rechts "Ich spiele mit" (Code eingeben). Wer schon zu einem Team gehört, wird direkt weitergeleitet.
- **Team erstellen** läuft über die Datenbankfunktion `create_team()`. Ein Trigger trägt den Ersteller als Trainer ein und erzeugt die Codes.
- **Einladung:** Jedes Team hat einen 6-stelligen **Teamcode** (ohne verwechselbare Zeichen wie 0/O, 1/I/L) und einen Link `/beitreten/CODE`. Die Seite zeigt den Teamnamen auch ohne Login (`team_preview()`). Beitreten heisst: E-Mail-Link, dann Vorname, Nachname, Feldspieler/Goalie, fertig (`join_team()`). Gross-/Kleinschreibung, Leerzeichen und Bindestriche im Code sind egal.
- **Zweiter Trainer:** eigener, 12-stelliger **Trainer-Code** (`team_secrets`, nur für Trainer lesbar) und Link `/trainer/beitreten/CODE`. Alle Trainer haben dieselben Rechte. Nur der Haupttrainer (Ersteller) kann andere Trainer entfernen und selbst nicht entfernt werden. `team_coaches` ersetzt in den Policies das bisherige `teams.coach_id`, das als "Besitzer" bleibt.
- **Spieler bearbeiten/entfernen:** Der Trainer ändert Name, Rolle und Rückennummer. "Entfernen" setzt `active = false` statt zu löschen, damit vergangene Anmeldungen für Statistiken bleiben. Inaktive Spieler sehen das Team nicht mehr (RLS). Tritt jemand mit demselben Konto wieder bei, wird er reaktiviert. Spieler ohne Handy kann der Trainer von Hand erfassen.
- **Wiederkehrende Trainings:** Checkbox "Jede Woche wiederholen" + Enddatum (Standard: 12 Termine, höchstens 52). Jeder Termin wird als eigene Zeile mit gemeinsamer `series_id` gespeichert. So lassen sich einzelne Termine ändern oder löschen, ohne Serien-Logik beim Lesen. Löschen geht einzeln oder "ab hier ganze Serie".
- **Eine Person gehört zu einem Team.** Ist jemand Trainer und Spieler, gilt die Trainerrolle. Mehrere Teams pro Person sind ein nächster Schritt (Team-Umschalter).
- **Demo-Modus:** Oben rechts gibt es jetzt "Neue Person (ohne Team)". Damit lässt sich das ganze Onboarding ohne Zugangsdaten durchspielen. Das Demo-Team hat den Code `EHC4DM` und schon eine Assistenztrainerin.
- **Getestet:** `supabase/tests/onboarding.test.sql` (22 pgTAP-Tests), dazu im Browser auf 375 px Breite im Demo-Modus und mit lokaler Supabase inkl. echtem Magic Link über Mailpit: Team erstellen, Serie anlegen, Spieler tritt per Link bei und meldet sich an, zweiter Trainer tritt bei, Spieler entfernen.

## Phase 3 – KI-Generator

- **Wo:** `src/lib/generator/claude.ts` (Logik, ohne Key), `src/lib/ai.ts` (liest `ANTHROPIC_API_KEY`, nur Server) und die Route `POST /api/plan-vorschlag`. Die Route prüft wie alle Aktionen, dass ein Trainer des eigenen Teams fragt. Der Key steht nur in der Umgebung, nie im Browser, nie im Repo. `.env.example` hat einen leeren Platzhalter.
- **Ohne Key** ist der Knopf "KI-Vorschlag" ausgeblendet; die App läuft wie bisher. Ruft trotzdem jemand die Route auf, kommt ein regelbasierter Plan mit Hinweis.
- **Modell:** `claude-opus-5-5` (aktuelles Standardmodell), änderbar über `ANTHROPIC_MODEL`. `effort: low`, weil die Aufgabe klein ist und der Trainer an der Bande nicht lange warten soll. Zeitlimit 30 Sekunden, ein automatischer Wiederholversuch.
- **Antwortformat:** Structured Outputs mit JSON-Schema (`items: [{exerciseId, durationMinutes}]`, `summary`). Die Begründung pro Übung habe ich weggelassen, eine kurze Gesamtbegründung reicht und wird über dem Plan angezeigt.
- **Nur eigene Übungen:** Der Prompt enthält nur Übungen, die zur Anzahl Spieler und Goalies passen, jeweils mit ID. Eine unbekannte ID macht die Antwort ungültig.
- **Prüfung:** Jede Antwort läuft durch `validatePlan` (Aufwärmen zuerst, Spielform/Cooldown am Schluss, keine Doppelungen und keine ähnlichen Übungen, Spieler- und Goalie-Zahl, Dauer je Übung, Minuten-Summe, nie drei intensive Übungen hintereinander). **Eine Ausnahme:** Stimmt nur die Minuten-Summe nicht oder liegt eine Dauer ausserhalb der Spanne, passe ich die Minuten mit `fitDurations` an (Übungen und Reihenfolge bleiben) und zeige einen Hinweis. Sprachmodelle verrechnen sich bei Summen gern; dafür den ganzen Vorschlag wegzuwerfen, wäre schade.
- **Rückfall:** Bei Netzwerkfehler, Zeitüberschreitung, API-Fehler, Ablehnung, abgeschnittener oder ungültiger Antwort erstellt die Route sofort einen regelbasierten Plan. Der Trainer sieht oben "KI-Vorschlag nicht verwendet: Grund". Gespeichert wird beim Plan, welcher Generator ihn wirklich erstellt hat (`claude`, `rule-based` oder `manual`).
- **Freitext:** Feld "Notiz für den KI-Vorschlag", höchstens 300 Zeichen. Spitze Klammern werden entfernt, und der Systemprompt sagt, dass die Notiz die Regeln nicht ändern kann. Selbst wenn, fängt die Prüfung jeden regelwidrigen Plan ab.
- **Server-seitiger Modell-Fallback** der API (`fallbacks: "default"`, Beta-Header `server-side-fallback-2026-07-01`) ist eingeschaltet: Lehnt das Modell eine Anfrage fälschlich ab, versucht die API es mit einem anderen Modell, bevor die App auf die Regeln zurückfällt. Abschalten: die zwei Zeilen in `claude.ts` entfernen.
- **Tests:** `src/lib/generator/claude.test.ts` (19 Tests) und `src/app/api/plan-vorschlag/route.test.ts` (5 Tests) mit gemocktem Client bzw. gemocktem SDK. `fetch` ist in diesen Tests gesperrt, ein echter Aufruf würde sie also scheitern lassen. Abgedeckt: gültige Antwort, Minuten-Korrektur, API-Fehler, keine Verbindung, Zeitüberschreitung, kein JSON, falsches Format, erfundene Übung, doppelte Übung, Goalie-Übung ohne Goalie, falsche Reihenfolge, Ablehnung, abgeschnittene Antwort, fehlender Key, fremdes Training, Spieler statt Trainer.
- **Im Browser geprüft** (375 px) mit einem lokalen Fake-Server statt der echten API (`ANTHROPIC_BASE_URL`): Vorschlag erscheinen, speichern, Rückfall bei Fehler 500 und bei ungültiger Antwort, Key taucht nicht im HTML auf. **Nicht geprüft:** ein Aufruf der echten Claude API (kein Key vorhanden) und damit die tatsächliche Qualität der Vorschläge.

## Phase 4 – Handy-Tauglichkeit

- **Installierbar:** `src/app/manifest.ts` (Name, Farben, Start auf `/start`, das je nach Rolle weiterleitet), Icons in `public/icons/` (192, 512, maskable) und `src/app/apple-icon.png` fürs iPhone. Das Icon ist selbst gezeichnet: "ET" über einem Puck in der App-Farbe.
- **Offline nur für den letzten Plan,** nicht für die ganze App. Anmeldungen und Pläne ändern sich laufend; eine veraltete Liste wäre schlimmer als ein klarer Hinweis "kein Empfang". Deshalb: Seitenaufrufe immer "Netz zuerst". Fällt das Netz aus, zeigt der Service Worker (`public/sw.js`) die Seite `/offline`.
- **Woher kommt der Plan offline?** Sobald ein Trainer einen Plan speichert oder einen gespeicherten Plan öffnet, legt die App eine Kopie im `localStorage` des Geräts ab (Titel, Zeiten, Übungen mit Beschreibung). `/offline` liest diese Kopie und zeigt sie gross und gut lesbar, ähnlich der Bandenansicht. Gespeichert wird immer nur der zuletzt gespeicherte bzw. geöffnete Plan.
- Der Service Worker speichert beim Installieren `/offline` samt JS/CSS vorab und hält Build-Dateien (`/_next/static`) im Cache. Er läuft nur im Produktionsbuild (`npm run build && npm start`), damit beim Entwickeln nichts hängen bleibt. `sw.js` wird nie vom Browser gecacht (Header in `next.config.ts`).
- **Geprüft** im Headless-Chrome auf 375 px: Manifest wird ausgeliefert, Service Worker aktiv, Plan gespeichert, Netz aus, Plan-Seite neu geladen: Die Offline-Seite zeigt "Kein Empfang" und alle Übungen.
- **375 px:** Alle Seiten automatisch auf horizontales Überlaufen geprüft (Startseite, Übungen, Trainings als Spieler, Trainer-Übersicht, Team, Training, Plan, Offline, Start, Beitreten, Trainer-Beitreten, Login, 404) und per Screenshot angeschaut. Kein Überlauf. Korrigiert: Im Kader rutschte "Bearbeiten" bei langen Namen in eine eigene Zeile (jetzt Name/Rolle zweizeilig, Knopf rechts), und der Platzhalter im Teamcode-Feld war in Grossbuchstaben gesperrt.
- **Nicht geprüft:** echte Installation auf einem iPhone/Android-Gerät (nur Headless-Chrome). iOS zeigt den Installationsdialog nicht selbst; man installiert über "Teilen → Zum Home-Bildschirm".

## Phase 5 – Startseite

- Die bisherige Startseite `/` ist jetzt die Landingpage: Einstieg ("Wer kommt? Was trainieren wir? Fertig."), drei Abschnitte **Wer kommt?**, **Welches Training passt?**, **Fertiger Plan in Sekunden**, ein Abschnitt **Preise – Bald verfügbar** ohne Zahlen und ein Schlussaufruf.
- **"Screenshots"** sind keine Bilder, sondern echte App-Bausteine (gleiche Klassen, Chips, Intensitätspunkte) in einem Handy-Rahmen (`src/components/landing.tsx`). Der Plan im dritten Abschnitt kommt wirklich aus dem regelbasierten Generator (fester Seed, damit er stabil bleibt). Vorteil: Ändert sich das Design, ändern sich die Bilder mit, und die Seite lädt ohne grosse Bilddateien.
- **Knopf "Team erstellen":** führt Besucher ohne Konto zum Login mit Rückkehr auf `/start` (dort Team erstellen). Wer schon angemeldet ist und kein Team hat, kommt direkt auf `/start`. Wer schon zu einem Team gehört, sieht stattdessen "Zu meinen Trainings". Im Demo-Modus ist die Standardrolle der Trainer; mit "Neue Person" oben rechts sieht man die Seite wie ein neuer Besucher.
- Der Satz "kostenlos ausprobieren" ist bewusst vage; Preise legst du fest. Kein Bezahlteil, wie vorgegeben.
- Geprüft auf 375 px und 1280 px (kein horizontales Überlaufen, Screenshots angeschaut).

## Extra 1 – Statistik

- Neue Seite **Statistik** (`/trainer/statistik`, im Menü für Trainer): Beteiligung pro Spieler in Prozent über 4, 8 oder 12 Wochen (Standard 8), sortiert von hoch nach tief, mit Balken, dazu Anzahl Trainings, Team-Durchschnitt und angemeldete Feldspieler/Goalies pro Training.
- **Definition:** Prozent = angemeldet ("dabei") geteilt durch alle Trainings im Zeitraum, die schon begonnen haben. Keine Antwort zählt als nicht dabei. Es gibt keine separate Anwesenheitskontrolle; die Anmeldung gilt als Teilnahme.
- **Einschränkung:** Es gibt noch kein Beitrittsdatum pro Spieler. Wer erst vor zwei Wochen beigetreten ist, wird über den ganzen Zeitraum gerechnet und hat deshalb einen tieferen Wert. Die Seite sagt das. Entfernte Spieler erscheinen nicht.
- Die Berechnung ist eine reine Funktion (`src/lib/stats.ts`, 6 Tests). Im Demo-Modus gibt es dafür neu vergangene Trainings der letzten 12 Wochen mit Anmeldungen.

## Extra 2 – Vorlagen

- Unter jedem Plan gibt es "+ Als Vorlage speichern" (Name, z. B. "Dienstag Passspiel"). Gespeichert werden Übungen, Reihenfolge, Dauern, Fokus und Eiszeit. In den Plan-Einstellungen erscheint dann "Oder eine Vorlage verwenden" mit Laden und Löschen.
- **Laden auf ein anderes Training:** Ist die Eiszeit anders, werden die Minuten proportional verteilt und auf die erlaubten Spannen der Übungen gebracht (`src/lib/templates.ts`, 4 Tests). Geht das nicht (z. B. 75-Minuten-Vorlage auf 45 Minuten), übernimmt der Editor die Eiszeit der Vorlage und sagt das; das Feld bleibt änderbar. Passt eine Übung nicht zur heutigen Gruppe (z. B. Goalie-Übung ohne Goalie), zeigt die normale Prüfung den Hinweis, und der Trainer tauscht die Übung.
- Vorlagen gehören dem **Team**, nicht einer Person: Alle Trainer des Teams sehen und nutzen sie, Spieler sehen sie nicht (Tabelle `plan_templates`, RLS, 9 pgTAP-Tests in `supabase/tests/extras.test.sql`).
- Die Übungen stehen als JSON-Liste in der Vorlage, ohne Fremdschlüssel. Wird eine eigene Übung später gelöscht, bleibt die Vorlage brauchbar; die fehlende Übung wird beim Laden übersprungen und gemeldet.
- Wer einen Plan aus einer Vorlage speichert, bekommt im Plan `generator = "template"`.

## Extra 3 – Eigene Übungen

- Auf **Übungen** sehen Trainer "+ Eigene Übung hinzufügen": Name, Beschreibung, Kategorie, Fläche, Spielerzahl von/bis, Dauer von/bis, nötige Goalies, Intensität und Fokus-Tags. Eigene Übungen tragen das Etikett "Eigene Übung", lassen sich mit "Nur eigene" filtern und vom Trainer löschen.
- **Sichtbarkeit:** Nur das eigene Team (Trainer und Spieler) sieht die Übung. Die Tabelle `exercises` hatte schon `team_id` und passende RLS-Regeln; neu sind 9 pgTAP-Tests dazu (fremdes Team sieht/ändert nichts, Spieler legen nichts an, niemand legt globale Übungen an).
- Der **Generator, die KI und die Vorlagen** verwenden eigene Übungen automatisch, weil sie dieselbe Liste bekommen. Eigene Übungen haben keine "Familie"; ähnliche Übungen erkennt der Generator also nur, wenn es dieselbe Übung ist.
- **Bearbeiten** gibt es bewusst noch nicht: Löschen und neu anlegen reicht für den Anfang und vermeidet Fragen wie "ändert sich ein gespeicherter Plan mit?".
- **Löschen** ist gesperrt, wenn die Übung in einem gespeicherten Plan steckt (Fremdschlüssel in der Datenbank, gleiche Regel im Demo-Modus). Der Trainer bekommt dann eine klare Meldung. In Vorlagen darf sie fehlen.
- Prüfung der Eingaben in `src/lib/exercise-input.ts` (4 Tests). Das Formular schickt ohne automatisches Zurücksetzen ab, damit bei einem Fehler nichts verloren geht.
- **Mit lokaler Supabase durchgeklickt** (375 px): Trainer A legt Übung an, Spieler A sieht sie ohne Lösch-Knopf, Trainer B sieht weder Übung noch Vorlage von Team A, Statistik lädt, ohne API-Key kein KI-Knopf, Trainer A löscht die Übung.

---

# Teil 3: Bereit für echte Nutzer

## Phase 1 – Deployment vorbereiten

- **Prüfung ohne Login:** Neue Datenbankfunktion `app_health()` (security definer, für `anon` freigegeben) liefert nur Zahlen (Schema-Version, Anzahl Bibliotheksübungen). So kann `/status` Erreichbarkeit, Migrationsstand und Seed prüfen, ohne Daten preiszugeben und ohne Service-Key.
- **Zwei Prüfwege:** `/status` (für Menschen, `noindex`) und `/api/health` (JSON, HTTP 503 wenn nicht bereit) plus `npm run check:deploy -- <url>`. Werte von Variablen werden nie angezeigt, nur gesetzt/fehlt/ungültig. Die Seite ist bewusst öffentlich: sie verrät nichts, was nicht ohnehin im Browser sichtbar ist (die `NEXT_PUBLIC_*`-Werte), und erspart einen Admin-Login.
- **Kein echter Claude-Aufruf in der Prüfung:** Nur ob der Schlüssel gesetzt ist, damit ein Neuladen von `/status` nichts kostet.
- **`NEXT_PUBLIC_SITE_URL`** neu: Links in Magic-Link-Mails und Einladungen (später Kalender-Abo, geteilte Pläne) nutzen diese Adresse, sonst die aus der Anfrage. Hinter Proxys ist der Host-Header nicht immer zuverlässig. Im Supabase-Modus gilt die Variable als Pflicht.
- **Datenbank einrichten im Browser:** DEPLOY.md beschreibt den SQL Editor als Hauptweg (kein Terminal nötig) und die Supabase CLI (`db push --include-seed`) als Alternative.
- **Cloud-Demo-Seed** (`supabase/cloud-demo-seed.sql`) statt Demo-Konten: In der Cloud kann man keine Konten mit Passwort per SQL anlegen, ohne das Auth-Schema zu manipulieren. Darum: Mäx meldet sich einmal an, trägt seine E-Mail ins Skript ein, das Skript legt ein Team mit 18 Spielern ohne Konto, 20 Trainings (8 Wochen zurück, 2 voraus) und Anmeldungen an. Mehrfach ausführbar (ersetzt das gleichnamige Team). Bricht mit klarer Meldung ab, wenn die E-Mail nicht ersetzt wurde oder das Konto fehlt. Das alte `supabase/demo-team.sql` (UUIDs von Hand) wurde entfernt.
- **SMTP-Hinweis:** Der eingebaute Supabase-Mailversand ist nur zum Testen gedacht. DEPLOY.md weist deutlich darauf hin, ohne einen bestimmten Anbieter vorzuschreiben.

## Phase 2 – CI und Qualitätssicherung

- **GitHub Actions** (`.github/workflows/ci.yml`) mit drei parallelen Jobs: (1) Lint, Typecheck, Unit-Tests, Build; (2) Playwright-E2E; (3) Datenbank-Tests. Alles im Mock-Modus bzw. gegen eine lokale Postgres im Runner, ohne Secrets.
- **Datenbank-Tests in CI** über `npx supabase db start` (nur Postgres im Docker des Runners, Migrationen + Seed) und `npx supabase test db`. Schlägt der Job wegen des Runners fehl (Docker-Image-Download), ist das unabhängig vom Code; lokal laufen die Tests mit `npx supabase start && npx supabase test db`.
- **E2E-Tests im Mock-Modus** mit `@playwright/test` (Version an die lokal vorinstallierten Browser angepasst). Personen werden über das Demo-Cookie gewählt (`u-new-…` = neue Person ohne Team), so dass Trainer und Spieler in getrennten Browser-Kontexten parallel handeln. Jeder Test läuft auf Desktop und auf 375 px (Touch) und prüft dabei, dass nichts seitlich überläuft. Der Mock-Speicher ist pro Server global, darum `workers: 1`.
- **Barrierefreiheit:** automatische Prüfung mit axe-core (WCAG 2.1 A/AA) auf allen Hauptseiten für Trainer, Spieler und Neue, plus Tastatur-Tests. Gefunden und behoben:
  - Kontraste: graue Hilfstexte (`slate-400/500`) eine Stufe dunkler, grüne/rote Flächen mit weisser Schrift auf `emerald-700`/`rose-700`.
  - Kopierfelder (Teamcode, Einladungslinks) hatten kein verknüpftes Label; jetzt `<label for>`, sprechende Knopfnamen und eine Live-Meldung «kopiert».
  - Rollenwahl im Demo-Modus hatte auf dem Handy kein Label (war `display:none`), jetzt `sr-only`.
  - Neu: Sprunglink «Zum Inhalt springen», gut sichtbarer Fokusrahmen für alle bedienbaren Elemente, reduzierte Animationen bei `prefers-reduced-motion`.
- Platzhaltertexte in Eingabefeldern bleiben hellgrau (sie sind kein Ersatz für Labels; alle Felder haben Labels).

## Phase 3 – Demo-Modus «Live ausprobieren»

- **Eine Sandbox pro Besucher, im Arbeitsspeicher:** `/demo` setzt ein zufälliges Cookie `demo_session` und öffnet die Trainer-Sicht eines frischen Beispielteams (gleiche Daten wie der Mock-Modus: 20 Spieler, Trainings, Anmeldungen, 12 Wochen Statistik). Alle Änderungen landen nur in dieser Sandbox, nie in Supabase. Funktioniert auch, wenn die App produktiv mit `DATA_SOURCE=supabase` läuft.
- **Zurücksetzen:** automatisch nach 1 Stunde Inaktivität und spätestens nach 4 Stunden; zusätzlich Knopf «Zurücksetzen» im gelben Demo-Banner. «Demo beenden» löscht die Sandbox und das Cookie. Maximal 200 Sandboxen pro Server-Instanz (älteste fliegen raus).
- **Bekannte Grenze auf Vercel:** Serverless-Instanzen teilen keinen Speicher. Landet ein Besucher auf einer anderen Instanz, startet seine Demo frisch. Für eine kurze Demo akzeptabel; robustere Variante (Redis/Vercel KV) in NEXT_STEPS.md.
- **Technisch:** `getRepository()` ist jetzt `async` und entscheidet pro Anfrage: Sandbox-Cookie → `MockRepository` mit eigenem Speicher, sonst wie bisher nach `DATA_SOURCE`. Der Mock-Speicher wird dem Repository im Konstruktor übergeben.
- **Führung in drei Schritten** auf der Trainer-Seite (nur in der Demo): Anmeldungen ansehen → Plan per Klick → Spieler-Sicht. Ziel: in unter einer Minute verstehen, was die App kann. «Live ausprobieren» ist der Hauptknopf auf der Startseite (oben und im Schlussteil).
- **Kein KI-Vorschlag in der Demo:** Anonyme Besucher sollen keine API-Kosten verursachen. Knopf ausgeblendet, API antwortet mit 403.
- Die Rollenwahl oben rechts (Trainer, Spieler, Neue Person) funktioniert auch in der Demo.

## Phase 4 – Umstieg leicht machen

- **CSV-Import:** Kopfzeile nötig, Spalten werden über Namen erkannt (Deutsch, Englisch, Französisch: «Name» oder «Vorname»/«Nachname», «Rolle»/«Position», «E-Mail», «Nummer»). Trennzeichen `;`, `,` oder Tab automatisch, Anführungszeichen, BOM und Windows-1252 (Excel) werden verstanden. «Nachname, Vorname» wird erkannt. Rollen: Goalie/Torhüter/Gardien/G → Goalie, alles Übliche für Feldspieler (inkl. leer) → Feldspieler, Unbekanntes (z. B. «Trainer») ist ein Fehler.
- **Vorschau im Browser, Prüfung auf dem Server:** Dieselbe Funktion (`parsePlayerCsv`) zeigt die Vorschau mit Fehlern pro Zeile und prüft beim Import auf dem Server erneut. Fehlerhafte Zeilen werden übersprungen, nicht der ganze Import abgebrochen. Doppelte (in der Datei oder schon im Kader) gelten als Fehler. Max. 100 Zeilen, 100 KB.
- **E-Mail nur für Trainer:** eigene Tabelle `player_contacts` mit Trainer-RLS, weil Spieler die Kaderliste sehen dürfen, aber nicht die Adressen der anderen. Wird später für Einladungen/Erinnerungen genutzt.
- **Kein Duplikat beim Beitritt:** `join_team` übernimmt einen importierten Spieler ohne Konto, zuerst über die importierte E-Mail (= Login-Adresse), sonst bei eindeutigem Namen (Gross-/Kleinschreibung egal). Bei zwei gleichen Namen entsteht ein neuer Eintrag, den der Trainer bereinigen kann.
- **Kalender-Abo:** `/kalender/<geheimer-token>.ics`, ohne Login (Kalender-Apps senden keine Cookies). Token: 32 Hex-Zeichen aus `gen_random_uuid()`, pro Team, für alle Mitglieder sichtbar (Spieler sollen abonnieren können). Trainer können ihn erneuern. Inhalt: Trainings 60 Tage zurück bis 400 Tage voraus, nur Termin, Ort und Fokus, keine Namen. Zeiten in UTC (keine VTIMEZONE nötig), Erinnerung 3 Stunden vorher. Öffentlicher Zugriff über security-definer-Funktion `team_calendar(token)`.
- **Teilbarer Plan:** Trainer klickt «Link zum Plan teilen» → `/plan/<token>` zeigt den gespeicherten Plan ohne Login, nur lesen, ohne Spielernamen, druckbar. Spätere Änderungen sind sofort sichtbar. «Freigabe aufheben» macht den Link ungültig. Die Seite ist `noindex`.
- Ungültige Links zeigen «Seite nicht gefunden». Weil die Seite gestreamt wird, ist der HTTP-Status dabei 200 statt 404 (Next.js-Verhalten mit Suspense); Suchmaschinen sind per `noindex` ausgeschlossen.
- **Grenze im Demo-Modus:** Kalender-Abo und geteilte Pläne lesen ohne Cookie den globalen Datenbestand, nicht die persönliche Demo-Sandbox. In der Demo funktioniert der geteilte Link darum nur im selben Browser.

## Phase 5 – Abo-Modell vorbereiten (ohne Zahlungen)

- **Grenzen an einer Stelle:** `src/lib/plans.ts` (`PLANS`). Gratis: 1 Team, regelbasierter Generator, 3 Vorlagen, keine KI, keine Statistik. Pro: bis 5 Teams, unbegrenzte Vorlagen, KI-Vorschlag, Statistik. Preis Pro: «Preis folgt» (`priceChfPerMonth: null`).
- **Alles Übrige bleibt gratis:** An-/Abmeldungen, Pläne, Übungsbibliothek, eigene Übungen, Kalender-Abo, CSV-Import, geteilte Pläne. Kernnutzen soll ohne Zahlung funktionieren, damit Teams umsteigen.
- **Abo gehört dem Konto, das Team erbt:** Tabelle `subscriptions` (eine Zeile pro Konto, Felder für Stripe vorbereitet). Die Stufe eines Teams ist die seines Besitzers, damit Assistenztrainer und Spieler mitprofitieren. Konten können ihr Abo nur lesen, nicht schreiben (nur Webhook/Service-Schlüssel).
- **Kein Abo-Eintrag = Standardstufe** `DEFAULT_PLAN` (Standard `free`). Während der Testphase kann Mäx `DEFAULT_PLAN=pro` setzen. Zahlungsverzug (`past_due`): Pro bleibt bis Periodenende.
- **Durchsetzung serverseitig** in Server Actions und API-Routen (KI-Route: 403 mit `proRequired`; Vorlagen: Zählung vor dem Speichern; Statistik: Seite zeigt Vorschau). Nicht per RLS, weil die Grenzen sonst doppelt (SQL und TS) gepflegt werden müssten. Für ein Hobby-Werkzeug ohne Missbrauchsanreiz reicht das.
- **Hinweise ohne zu nerven:** Pro-Funktionen bleiben sichtbar (mit kleinem «Pro»-Abzeichen), der Hinweis erscheint erst beim Klick, in ruhigem Blau statt Warnfarbe, schliessbar, mit Link zu `/preise` und dem Satz «Alles andere bleibt gratis». Keine Pop-ups, keine Wiederholungen. Der KI-Knopf erscheint nur, wenn ein API-Schlüssel eingerichtet ist.
- **Beispielteam und Demo sind Pro**, damit Interessierte alles sehen. Neu erstellte Teams sind Gratis.
- **Stripe nicht eingebaut**, nur Anschlussstelle `src/lib/billing.ts` (Interface `BillingProvider`) und Webhook-Route `/api/billing/webhook` (501). Ablauf in NEXT_STEPS.md.
- **Mehrere Teams:** Grenze vorbereitet, Team-Wechsler noch nicht gebaut (heute kann ein Konto nur einem Team angehören).

## Phase 6 – Rechtliches und Vertrauen

- **Rechtstexte als Vorlage:** `/datenschutz` und `/impressum` mit gelb markierten Platzhaltern in `[ECKIGEN KLAMMERN]`. Alle Angaben (Name, Adresse, E-Mail, Hosting-Region usw.) stehen zentral in `src/lib/legal.ts`. Oben auf beiden Seiten steht deutlich «⚠️ Vorlage – vor der Veröffentlichung prüfen lassen». Inhalt orientiert sich am revDSG (Bearbeitungszwecke, Auftragsbearbeiter Supabase/Vercel/E-Mail-Dienst/Anthropic, Bekanntgabe ins Ausland, Aufbewahrung, Rechte). Keine Rechtsberatung.
- **Datenexport:** `/konto` → «Daten herunterladen» liefert eine JSON-Datei (`/api/meine-daten`, Datenbankfunktion `export_my_data`): Konto, eigene Spielereinträge mit An-/Abmeldungen, als Trainer zusätzlich die Teamdaten. JSON statt PDF, weil maschinenlesbar (Recht auf Datenherausgabe).
- **Konto löschen:** Bestätigung durch Eintippen von «LÖSCHEN» (kein Browser-Dialog). Datenbankfunktion `delete_my_account` löscht Spielereinträge, Trainerrollen und den Eintrag in `auth.users`. Besitzt die Person ein Team, übernimmt der nächste Trainer; gibt es keinen, wird das Team mit allem gelöscht. Danach Abmeldung und Seite «Dein Konto ist gelöscht». Kein «Papierkorb», weil das revDSG schnelle Löschung erwartet und Mäx kein Support-Team hat.
- **Eingaben serverseitig geprüft:** `src/lib/validate.ts` (Länge, Zahlenbereiche, erlaubte Werte, Steuerzeichen entfernen) in allen Server Actions; zusätzlich Längen-Constraints in der Datenbank (Migration `20261223000000_konto.sql`), damit auch direkte API-Aufrufe begrenzt sind. Gespeicherte Pläne werden vollständig neu validiert.
- **Rate-Limits:** KI-Vorschlag 10 pro 10 Minuten und Konto, Teamcode-Beitritt 20 pro 10 Minuten und IP, Magic Link 5 pro 10 Minuten und IP (`src/lib/rate-limit.ts`, im Speicher). Weil Vercel mehrere Instanzen haben kann, zählt die Datenbank zusätzlich (`rate_limit_check`): Beitritt per Code 20 pro 10 Minuten und Konto, Teamvorschau anonym 300 bzw. angemeldet 30 pro 10 Minuten. Unbekannte Codes liefern `null` statt Fehler, damit Fehlversuche mitgezählt werden (ein Fehler würde die Zählung zurückrollen).
- **Keine Geheimnisse im Client:** `npm run check:secrets` durchsucht nach dem Build `.next/static` nach API-Schlüsseln (Anthropic, Supabase Secret/service_role, Stripe) und nach den Werten aller gesetzten Server-Variablen. Läuft in der CI nach jedem Build. Server-Schlüssel werden nur in Server-Dateien gelesen, kein `NEXT_PUBLIC_` für Geheimnisse.
- Der Kopfbereich hat neu den Link «Konto», die Fusszeile «Preise · Datenschutz · Impressum».

## Extra 1 – E-Mail-Erinnerung (vorbereitet, ohne Versand)

- **Wer, wann:** Täglicher Job `/api/cron/erinnerungen` (Vercel Cron in `vercel.json`, 16:00 UTC = 17 Uhr Winterzeit / 18 Uhr Sommerzeit) für alle Trainings von morgen. Empfänger: aktive Spieler mit bekannter E-Mail (Konto oder CSV-Kontakt), Erinnerungen eingeschaltet, noch keine An- oder Abmeldung, Anmeldung noch offen. Pro Training und Adresse höchstens eine Mail.
- **Kein echter Versand:** `src/lib/email/sender.ts` mit Interface `EmailSender`. Heute gibt es nur `console` (eine Logzeile, Adresse maskiert) und `outbox` (Tests). Ein echter Dienst ist eine neue Klasse plus `EMAIL_PROVIDER`, siehe NEXT_STEPS.md.
- **Schutz:** Ohne `CRON_SECRET` ist der Job aus (503). Mit falschem Geheimnis 401 (zeitkonstanter Vergleich). `?probe=1` zählt nur.
- **Teamübergreifendes Lesen** braucht im Supabase-Modus `SUPABASE_SERVICE_ROLE_KEY`; die Datenbankfunktion `reminder_jobs` ist nur für `service_role` ausführbar, nicht für Browser-Clients (pgTAP-getestet).
- **Abmelden:** Spieler schalten Erinnerungen unter «Konto» aus (`players.reminders_enabled`). Jede Mail enthält den Hinweis und einen `List-Unsubscribe`-Kopf auf `/konto`.
- **Trainer-Vorschau:** Auf der Trainingsseite (bei offener Anmeldung und fehlenden Antworten) zeigt «E-Mail-Erinnerung (Vorschau)» den genauen Text.
- Demo-Spieler haben erfundene Adressen `vorname.nachname@demo.local` (werden nie zugestellt).

## Extra 2 – Mehrsprachigkeit vorbereitet

- **Eigene kleine Lösung statt Bibliothek:** `src/i18n/` mit Wörterbüchern als TypeScript-Objekte (`messages/de.ts`, `messages/fr.ts`). Vorteil: Tippfehler in Schlüsseln fallen beim Typecheck auf, keine zusätzliche Abhängigkeit, funktioniert mit Server Components. Wechsel auf `next-intl` bleibt später einfach, weil die Struktur gleich ist.
- **Deutsch ist Referenz und vollständig**, Französisch ist `DeepPartial`: fehlende Schlüssel fallen automatisch auf Deutsch zurück. Ein Test prüft, dass Französisch keine Schlüssel hat, die es im Deutschen nicht gibt, und misst die Abdeckung.
- **Was übersetzt ist:** Navigation, Demo-Banner, Fusszeile, An-/Abmelde-Begriffe, Fokus/Rollen. Die Seiteninhalte sind noch fest auf Deutsch; beim Umstellen einer Seite werden ihre Texte nach `de.ts` verschoben. Die bestehenden Beschriftungen (`FOCUS_LABELS` usw.) kommen bereits aus dem Wörterbuch.
- **Sprachwahl per Cookie** `sprache`, umschaltbar in der Fusszeile («Français (bêta)» mit Hinweis, dass die meisten Seiten noch Deutsch sind). Keine Sprach-URLs (`/fr/...`), weil das alle Routen ändern würde; für SEO der Landingpage später sinnvoll (NEXT_STEPS).
- **`lang`-Attribut:** Das `<html>` bleibt `de-CH` (statische Hülle wegen Partial Prerendering); Kopf- und Fusszeile tragen das `lang` der gewählten Sprache, damit Screenreader richtig vorlesen.
- Die französischen Texte sind ein Entwurf und müssen von einer französischsprachigen Person geprüft werden.

## Extra 3 – Eisfeld-Skizzen

- **26 Übungen mit Skizze** (verlangt waren mindestens 15): die Aufwärm-Klassiker, Pass- und Breakout-Übungen, 2-gegen-1, 3-gegen-2, Schussformen, Powerplay/Boxplay, Skating und zwei Spielformen. Auswahl nach Häufigkeit in Amateur-Trainings und danach, wie oft der Generator die Übung wählt.
- **Daten statt Bilder:** `data/diagrams.ts` beschreibt Spieler, Gegner, Goalies, Pylonen und Wege in Feld-Koordinaten (200 × 85 Fuss, Angriff immer nach rechts). `src/components/rink-diagram.tsx` zeichnet daraus ein SVG. Vorteile: klein, scharf auf jedem Handy, druckbar, leicht zu ergänzen und später für einen Skizzen-Editor wiederverwendbar.
- **Zeichensprache wie auf der Taktiktafel:** durchgezogen = Laufweg, gestrichelt = Pass, dick = Schuss, gepunktet = rückwärts. Legende unter jeder Skizze. Blaue Kreise = eigene Spieler, weisse Kreise mit rotem × = Gegner, «G» = Goalie, «T» = Trainer.
- **Ganzes oder halbes Feld** je nach Übung, damit Zonen-Übungen gross genug sind.
- Die Skizze ist eingeklappt («Skizze anzeigen»), damit die Übungsliste kurz bleibt. Jede Skizze hat Titel und Kurzbeschreibung für Screenreader.
- Ein Test prüft, dass jede Skizze zu einer existierenden Übung gehört und alle Punkte auf dem Eis liegen.
