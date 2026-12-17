# Nächste Schritte

Grob nach Nutzen sortiert.

## Kurzfristig (vor dem ersten echten Einsatz)

1. **Supabase-Modus gegen ein echtes Projekt testen.** Migration, Seed, Login, RLS-Policies (insbesondere Anmeldeschluss) mit zwei echten Konten durchspielen. Ideal: automatisierte RLS-Tests mit `supabase test db` (pgTAP).
2. **Spieler verwalten in der App:** Heute kommen Spieler per SQL ins Team. Nötig sind eine Kaderseite für den Trainer und Einladungslinks (Magic Link) für Spieler.
3. **Trainings bearbeiten und löschen**, inkl. Serien ("jeden Dienstag 20:15").
4. **Übungen pflegen:** Eigene Übungen pro Team anlegen (Tabelle unterstützt `team_id` bereits), Lieblingsübungen markieren, Übungen ausschliessen.

## Generator

5. **KI-Generator** über die Claude API hinter der bestehenden `PlanGenerator`-Schnittstelle (Konzept in `DECISIONS.md`): Begründungen pro Übung, Freitext-Wünsche, Rückgriff auf den regelbasierten Generator bei ungültiger Antwort.
6. **Planung über mehrere Trainings:** Übungen der letzten Trainings seltener wählen, Schwerpunkte über einen Monat verteilen.
7. **Gruppen aufteilen:** Bei vielen Spielern parallele Stationen (zwei Übungen gleichzeitig auf verschiedenen Eisflächen) statt Rotation.
8. **Skizzen zu Übungen** (einfache Eisfeld-Diagramme), Video-Links.

## Kommunikation

9. **Benachrichtigungen bei Anmeldeschluss:** Erinnerung an Spieler ohne Antwort (z. B. 24 Std. vorher), Zusammenfassung an den Trainer nach Anmeldeschluss. Umsetzbar mit Supabase Edge Functions + Cron und Web-Push oder E-Mail.
10. **Echtzeit-Zähler** mit Supabase Realtime statt Neuladen alle 15 Sekunden.
11. **Plan teilen:** Link für Spieler und Co-Trainer, PDF-Export.

## Club und Statistik

12. **Mehrere Teams pro Club** und mehrere Trainer pro Team (`clubs`, `team_coaches`).
13. **Spielerstatistiken:** Trainingsbesuche pro Spieler, Tore/Assists pro Spiel, Goalie-Fangquote.
14. **Matches** neben Trainings (Aufgebot, Linien).

## Produkt

15. **Abo-Modell** (z. B. gratis für ein Team, kostenpflichtig für Clubs mit mehreren Teams und KI-Generator).
16. PWA (installierbar, offline lesbarer Plan an der Bande), Mehrsprachigkeit (FR/IT/EN).
