# Deployment: Schritt für Schritt

Diese Anleitung bringt die App ins Internet, so dass ein echtes Team sie nutzen kann.
Du brauchst etwa 30–45 Minuten. Alles läuft im Browser, ein Terminal ist nicht nötig
(Abschnitt «Variante mit Terminal» ist optional).

**Was du brauchst**

- Ein GitHub-Konto mit Zugriff auf dieses Repository
- Ein Konto bei [Supabase](https://supabase.com) (Datenbank und Login, Gratis-Stufe reicht)
- Ein Konto bei [Vercel](https://vercel.com) (Hosting, Gratis-Stufe «Hobby» reicht zum Testen)
- Optional: ein E-Mail-Versanddienst für die Login-Mails (siehe Schritt 4)
- Optional: einen Claude-API-Schlüssel für den KI-Vorschlag (siehe Schritt 8)

Reihenfolge: Supabase → Datenbank → Vercel → Login-Adressen → Prüfen → Demo-Team.

---

## 1. Supabase-Projekt anlegen

1. Auf [supabase.com/dashboard](https://supabase.com/dashboard) anmelden und **New project** wählen.
2. Name: z. B. `eistraining`.
3. **Database Password**: Ein starkes Passwort generieren lassen und in deinem Passwort-Manager speichern.
   Die App selbst braucht es nicht, nur du für die Variante mit Terminal.
4. **Region**: Wenn angeboten *Central Europe (Zurich)*, sonst *Central EU (Frankfurt)*.
   Daten in der Schweiz oder EU machen die Datenschutzerklärung einfacher.
5. **Create new project** und 1–2 Minuten warten.

## 2. Datenbank einrichten

Im Supabase-Projekt links **SQL Editor** öffnen. Dann die folgenden Dateien aus dem Repository
**der Reihe nach** öffnen (auf GitHub die Datei anklicken, rechts oben «Copy raw file»),
in den SQL Editor einfügen und **Run** klicken. Jede Datei muss «Success» melden, bevor die nächste kommt.

| # | Datei | Was sie macht |
|---|---|---|
| 1 | `supabase/migrations/20261217000000_initial_schema.sql` | Tabellen und Zugriffsregeln |
| 2 | `supabase/migrations/20261218000000_onboarding.sql` | Teamcodes, Beitritt, mehrere Trainer |
| 3 | `supabase/migrations/20261219000000_plan_templates.sql` | Vorlagen |
| 4 | `supabase/migrations/20261220000000_health.sql` | Prüffunktion für die Statusseite |
| 5 | `supabase/migrations/20261221000000_umstieg.sql` | CSV-Kontakte, Kalender-Abo, geteilte Pläne |
| 6 | `supabase/migrations/20261222000000_abo.sql` | Abo-Status (Gratis/Pro) |
| 7 | `supabase/migrations/20261223000000_konto.sql` | Konto löschen, Datenexport, Rate-Limits, Längenprüfungen |
| 8 | `supabase/migrations/20261224000000_erinnerungen.sql` | E-Mail-Erinnerungen (vorbereitet) |
| … | alle weiteren Dateien in `supabase/migrations/`, nach Datum sortiert | spätere Erweiterungen |
| Z | `supabase/seed.sql` | Übungsbibliothek (70 Übungen) |

> Neue Migrationen kommen mit späteren Versionen dazu. Die Dateinamen beginnen mit dem Datum,
> die Reihenfolge ist also immer die alphabetische. `seed.sql` immer zuletzt; sie darf mehrfach laufen.

Wenn eine Datei mit «already exists» abbricht, wurde sie schon eingespielt: einfach mit der nächsten weitermachen.

## 3. Projekt auf Vercel verbinden

1. Auf [vercel.com/new](https://vercel.com/new) mit GitHub anmelden und das Repository `Trainingsplaner` **importieren**.
2. Framework: *Next.js* wird automatisch erkannt. Build-Befehl und Ordner nicht ändern.
3. Unter **Environment Variables** die Variablen aus der Tabelle unten eintragen.
   `NEXT_PUBLIC_SITE_URL` kennst du erst nach dem ersten Deployment: vorerst
   `https://<projektname>.vercel.app` eintragen (Vercel zeigt den Namen beim Import an).
4. **Deploy** klicken. Nach 2–3 Minuten bekommst du eine Adresse wie `https://eistraining.vercel.app`.
5. Stimmt die Adresse nicht mit `NEXT_PUBLIC_SITE_URL` überein: unter *Settings → Environment Variables*
   korrigieren und unter *Deployments → … → Redeploy* neu bauen.

### Umgebungsvariablen

| Variable | Wert | Wo du ihn findest |
|---|---|---|
| `DATA_SOURCE` | `supabase` | Fester Wert. (`mock` = reine Demo ohne Datenbank) |
| `NEXT_PUBLIC_SUPABASE_URL` | z. B. `https://abcdefgh.supabase.co` | Supabase → *Project Settings → Data API* → **Project URL** (auch im «Connect»-Dialog oben) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | langer Schlüssel | Supabase → *Project Settings → API Keys* → **anon public** bzw. **publishable key**. *Nicht* den `service_role`/`secret` Key! |
| `NEXT_PUBLIC_SITE_URL` | z. B. `https://eistraining.vercel.app` | Deine Vercel-Adresse (Vercel → Projekt → *Domains*), ohne `/` am Schluss |
| `ANTHROPIC_API_KEY` | optional | Claude Console → *Settings → API Keys*. Leer lassen = KI-Vorschlag ausgeblendet |
| `ANTHROPIC_MODEL` | optional | Leer lassen (Standard `claude-opus-5-5`) |
| `DEFAULT_PLAN` | optional, `free` oder `pro` | Leer = `free`. Während der Testphase `pro`, dann haben alle Teams alle Funktionen |
| `CRON_SECRET` | optional | Selbst erfinden, z. B. `openssl rand -hex 32`. Schaltet den täglichen Erinnerungs-Job ein (heute ohne echten Versand). Leer = Job aus |
| `SUPABASE_SERVICE_ROLE_KEY` | optional, **geheim** | Nur für den Erinnerungs-Job. Supabase → *Project Settings → API Keys* → **service_role** / **secret**. Erst eintragen, wenn ein Versanddienst eingebaut ist |
| `EMAIL_PROVIDER` | optional | Leer lassen (= `console`, nichts wird verschickt) |

Wichtig:

- Der `anon`/`publishable` Schlüssel darf öffentlich sein. Die Rechte regeln die Zugriffsregeln (RLS) in der Datenbank.
- Den `service_role`/`secret` Schlüssel braucht die App für den normalen Betrieb **nicht**. Er ist nur für den
  späteren E-Mail-Erinnerungs-Job gedacht, liegt dann ausschliesslich als Server-Variable in Vercel
  (nie mit `NEXT_PUBLIC_` davor) und gehört nie ins Repository.
- `ANTHROPIC_API_KEY` ist geheim. Nur in Vercel eintragen, nie ins Repository.
- Nach jeder Änderung an Variablen neu deployen (*Redeploy*), sonst gelten die alten Werte.

## 4. Login (Magic Link) konfigurieren

In Supabase unter **Authentication**:

1. *Sign In / Providers* → **Email** muss eingeschaltet sein (Standard). «Confirm email» kann eingeschaltet bleiben.
2. *URL Configuration*:
   - **Site URL**: deine Vercel-Adresse, z. B. `https://eistraining.vercel.app`
   - **Redirect URLs** → *Add URL*: `https://eistraining.vercel.app/auth/callback`
     (für Vorschau-Deployments zusätzlich `https://*-<dein-vercel-team>.vercel.app/**`)
3. **E-Mail-Versand (wichtig für echte Nutzer):** Der eingebaute Versand von Supabase ist nur zum Testen gedacht.
   Er schickt nur wenige Mails pro Stunde und je nach Projekt nur an Mitglieder deines Supabase-Teams.
   Für ein echtes Team unter *Authentication → Emails → SMTP Settings* einen eigenen Versanddienst eintragen
   (z. B. Resend, Brevo, Postmark oder das SMTP deines Mail-Anbieters). Absender z. B. `noreply@deine-domain.ch`.
4. Optional: unter *Emails → Templates* den Text der Mail «Magic Link» auf Deutsch übersetzen.
   Den Platzhalter `{{ .ConfirmationURL }}` unverändert lassen.

## 5. Prüfen

1. `https://<deine-adresse>/status` öffnen. Die Seite zeigt für jede Variable und die Datenbank,
   ob alles stimmt, mit Hinweis was zu tun ist. Ziel: oben steht **«✓ Alles bereit»**.
2. Alternativ im Terminal: `npm run check:deploy -- https://<deine-adresse>`
3. Startseite öffnen → *Anmelden* → eigene E-Mail → Link in der Mail klicken. Du landest eingeloggt in der App.

## 6. Demo-Team einspielen (optional)

Damit du die App mit Daten zeigen kannst:

1. In der App einmal mit deiner E-Mail anmelden (Schritt 5.3). **Kein** Team anlegen.
2. In Supabase → SQL Editor den Inhalt von `supabase/cloud-demo-seed.sql` einfügen.
3. Oben im Skript `DEINE-EMAIL@beispiel.ch` durch deine E-Mail ersetzen und **Run** klicken.
4. In der App neu laden: Du bist Trainer von «Demo-Team» mit 18 Spielern, Trainings der letzten
   8 Wochen (für die Statistik) und den nächsten 2 Wochen.

Das Skript darf mehrfach laufen, es ersetzt dann das Demo-Team. Für dein echtes Team legst du
einfach ein neues Team in der App an.

## 7. Erstes echtes Team einladen

1. In der App als Trainer *Team* öffnen. Dort stehen Teamcode und Einladungslink.
2. Link in den Team-Chat schicken. Spieler melden sich per E-Mail an und treten dem Team bei.
3. Weitere Trainer bekommen den separaten Trainer-Link.

## 8. KI-Vorschlag einschalten (optional)

1. Auf [console.anthropic.com](https://console.anthropic.com) ein Konto anlegen, Zahlungsmittel hinterlegen
   und unter *Settings → Limits* ein monatliches Ausgabenlimit setzen (z. B. 10 USD).
2. Unter *Settings → API Keys* einen Schlüssel erstellen.
3. In Vercel als `ANTHROPIC_API_KEY` eintragen und neu deployen.
4. Auf `/status` steht danach «KI-Vorschlag: Schlüssel gesetzt». Im Planeditor erscheint «✨ KI-Vorschlag».

Ein Vorschlag kostet je nach Modell etwa 1–3 Rappen. Pro Nutzer gibt es ein Rate-Limit.

## 9. Rechtstexte ausfüllen (vor dem ersten echten Team)

1. In `src/lib/legal.ts` alle Werte in `[ECKIGEN KLAMMERN]` ersetzen: Name, Adresse, E-Mail, Region der Datenbank
   (Schritt 1.4), ob du den KI-Vorschlag nutzt, Versanddienst für Mails.
2. `/datenschutz` und `/impressum` durchlesen. Gelb markierte Stellen sind noch Platzhalter.
3. **Die Texte sind Vorlagen und keine Rechtsberatung.** Vor dem Einsatz mit echten Personen von einer Fachperson
   prüfen lassen (z. B. Datenschutzberatung, Anwaltskanzlei oder der Rechtsdienst deines Verbands).
4. Den Hinweis «Vorlage – vor der Veröffentlichung prüfen lassen» erst entfernen, wenn das geschehen ist
   (`ReviewNotice` in `src/components/legal-text.tsx`).

## 10. E-Mail-Erinnerungen (später)

Vorbereitet, aber ohne echten Versand: Jeden Tag gegen 17 Uhr (Vercel Cron, `vercel.json`) sucht `/api/cron/erinnerungen`
die Spieler, die sich für das Training von morgen noch nicht gemeldet haben. Heute wird nur eine Logzeile geschrieben.
Zum Einschalten braucht es einen Versanddienst im Code (siehe NEXT_STEPS.md, «E-Mail-Versand»), dann
`CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` und `EMAIL_PROVIDER` setzen. Ohne `CRON_SECRET` bleibt der Job aus.

---

## Variante mit Terminal (optional)

Statt Schritt 2 im Browser:

```bash
npm install
npx supabase login                       # öffnet den Browser
npx supabase link --project-ref <ref>    # <ref> = Teil vor .supabase.co in der Project URL
npx supabase db push --include-seed      # spielt alle Migrationen und seed.sql ein
```

Spätere Migrationen kommen mit `npx supabase db push` dazu.

## Probleme und Lösungen

| Meldung / Problem | Lösung |
|---|---|
| `/status`: «Migrationen fehlen» | Schritt 2 wiederholen, alle Dateien in `supabase/migrations/` der Reihe nach |
| `/status`: «Übungsbibliothek ist leer» | `supabase/seed.sql` im SQL Editor ausführen |
| `/status`: «Supabase lehnt den Schlüssel ab» | `NEXT_PUBLIC_SUPABASE_ANON_KEY` neu kopieren (anon/publishable, nicht secret), Redeploy |
| `/status`: «Datenbank nicht erreichbar» | URL prüfen. Gratis-Projekte pausieren nach einer Woche ohne Nutzung: im Dashboard «Restore» |
| Login-Mail kommt nicht | Spam-Ordner. Eigenes SMTP eintragen (Schritt 4.3). Supabase → *Authentication → Logs* |
| Link in der Mail führt auf `localhost` | Site URL und Redirect URLs in Supabase (Schritt 4.2) und `NEXT_PUBLIC_SITE_URL` prüfen |
| Nach dem Login «Anmeldung fehlgeschlagen» | Link im selben Browser öffnen, in dem er angefordert wurde. Links sind 1 Stunde gültig |
| Änderungen an Variablen wirken nicht | In Vercel *Redeploy* |
| «Zu viele Versuche» / «Kurze Pause» beim Beitritt | Rate-Limit gegen Durchprobieren von Codes. 10 Minuten warten |
| Cron-Job meldet «CRON_SECRET fehlt» | Erwartet, solange die Erinnerungen nicht eingeschaltet sind |
