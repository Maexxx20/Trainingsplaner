# Nächste Schritte

Stand nach Teil 2. Grob nach Nutzen sortiert.

## Vor dem ersten echten Team

1. **Echtes Supabase-Projekt aufsetzen** (bisher nur lokal getestet): Migrationen, Seed, Redirect-URL, eigener SMTP-Dienst für die Magic Links (der eingebaute Versand ist auf wenige Mails pro Stunde begrenzt). Danach einmal den ganzen Ablauf mit zwei echten Handys durchspielen.
2. **Hosting** (z. B. Vercel) mit `DATA_SOURCE=supabase` und HTTPS. Erst dann ist die App wirklich installierbar (PWA braucht HTTPS).
3. **KI-Vorschlag mit echtem Key ausprobieren** und ein paar Vorschläge beurteilen. Die Prüfregeln verhindern ungültige Pläne, aber ob die Vorschläge fachlich gut sind, muss ein Trainer sagen. Kosten pro Vorschlag im Auge behalten (Modell über `ANTHROPIC_MODEL` wählbar).
4. **Datenschutz:** Datenschutzerklärung und Impressum, Löschung eines Kontos auf Wunsch (heute nur über Supabase).

## Funktionen

5. **Benachrichtigungen:** Erinnerung an Spieler ohne Antwort (z. B. 24 Std. vorher) und Zusammenfassung an den Trainer nach Anmeldeschluss (Web-Push oder E-Mail über Supabase Edge Functions + Cron).
6. **Mehrere Teams pro Person** (z. B. Trainer der Junioren und Spieler bei den Senioren) mit Team-Umschalter.
7. **Beitrittsdatum** pro Spieler, damit die Statistik neue Spieler fair rechnet; Anwesenheit vom Trainer bestätigen lassen statt Anmeldung = Teilnahme.
8. **Eigene Übungen bearbeiten**, Übungen als Favorit markieren oder für das Team ausblenden.
9. **Plan teilen** mit Spielern (Lesezugriff) und als PDF.
10. **Echtzeit-Zähler** mit Supabase Realtime statt Neuladen alle 15 Sekunden.
11. **Planung über mehrere Trainings:** zuletzt verwendete Übungen seltener wählen, Schwerpunkte über einen Monat verteilen. Die KI kann dafür die letzten Pläne als Kontext bekommen.
12. **Skizzen zu Übungen** (einfache Eisfeld-Diagramme).

## Produkt

13. **Preise festlegen** (Platzhalter auf der Startseite). Naheliegend: ein Team gratis, KI-Vorschlag und mehrere Teams pro Club kostenpflichtig.
14. **Clubs** mit mehreren Teams und gemeinsamer Übungssammlung.
15. Mehrsprachigkeit (FR/IT/EN).
