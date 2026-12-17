# Zusammenfassung Teil 2

Ziel: Aus dem Prototyp wird etwas, das ein echtes Team ausprobieren kann. Details zu jeder Entscheidung in `DECISIONS.md`.

## Was neu ist

- **Supabase-Modus abgesichert:** lokale Supabase mit allen Migrationen, RLS-Tests mit zwei Teams und den Rollen Trainer/Spieler, Demo-Skript für lokale Konten.
- **Onboarding:** Anmeldung per Magic Link, Team erstellen, Spieler treten per Link oder 6-stelligem Teamcode bei (Name, Feldspieler/Goalie, fertig). Trainer bearbeiten und entfernen Spieler, laden einen zweiten Trainer ein und legen wiederkehrende Trainings an (z. B. jeden Dienstag 18:15, 60 Min.). Im Demo-Modus geht alles ohne Zugangsdaten ("Neue Person" oben rechts).
- **KI-Vorschlag:** Route `/api/plan-vorschlag` über die Claude API, Key nur aus `ANTHROPIC_API_KEY`. Die KI wählt nur Übungen aus der Sammlung (per ID), jede Antwort läuft durch die bestehenden Prüfregeln, bei Fehler oder ungültiger Antwort kommt automatisch ein regelbasierter Plan. Freitext-Notiz für den Trainer. Ohne Key ist der Knopf ausgeblendet.
- **Handy:** installierbar (Manifest, Icon), der zuletzt gespeicherte Plan ist offline lesbar, alle Seiten auf 375 px geprüft und korrigiert.
- **Startseite** mit drei Abschnitten, Darstellungen aus echten App-Bausteinen, "Team erstellen" und Preis-Platzhalter "Bald verfügbar".
- **Extras:** Statistik zur Trainingsbeteiligung, Pläne als Vorlage, eigene Übungen pro Team.

## Was getestet ist

- 165 Unit-Tests (`npm test`), davon 24 für die KI mit gemockter API: gültige Antwort, API-Fehler, keine Verbindung, Zeitüberschreitung, kein JSON, erfundene/doppelte Übung, Goalie-Übung ohne Goalie, falsche Reihenfolge, Ablehnung, abgeschnittene Antwort, fehlender Key. `fetch` ist in diesen Tests gesperrt.
- 70 Datenbank-Tests (`npx supabase test db`, pgTAP): fremde Teams sehen nichts, Spieler ändern nur die eigene Anmeldung und nur bis zum Anmeldeschluss, Trainer verwalten nur ihr Team, dazu Onboarding, Vorlagen, eigene Übungen.
- Build, Lint und Typecheck grün nach jeder Phase.
- Im Headless-Chrome auf 375 px durchgeklickt: Demo-Modus (alle Seiten, Onboarding, Vorlagen, eigene Übungen, Offline-Plan) und lokale Supabase mit echtem Magic Link über Mailpit (Onboarding, Team-Trennung, Vorlagen, eigene Übungen, Statistik). Der KI-Ablauf mit einem lokalen Fake-Server statt der echten API.

## Was nicht getestet werden konnte

- **Echte Claude API:** kein Key vorhanden. Ob die Vorschläge fachlich gut sind, ist offen; ungültige Vorschläge fängt die App ab.
- **Echtes Supabase-Projekt in der Cloud** und echter Mailversand: nur lokal mit Mailpit.
- **Installation auf echten Handys** (iPhone/Android): nur Headless-Chrome. Die PWA braucht im Betrieb HTTPS.
- Lasttests und Verhalten mit vielen Teams.
