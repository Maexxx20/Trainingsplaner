# Eishockey-Trainingsplaner (MVP)

Web-App für Amateur-Eishockeyclubs: Spieler melden sich für Trainings an oder ab, und der Trainer lässt sich aus Eiszeit, Fokus und den angemeldeten Feldspielern/Goalies automatisch einen Trainingsplan erstellen.

## Schnellstart (ohne Supabase)

```bash
npm install
cp .env.example .env.local   # DATA_SOURCE=mock ist voreingestellt
npm run dev
```

Dann http://localhost:3000 öffnen.

## Struktur

- `src/app` – Seiten (Next.js App Router)
- `src/lib/data` – Datenschicht (Mock und Supabase, umschaltbar über `DATA_SOURCE`)
- `src/lib/generator` – Trainingsgenerator
- `data/` – Übungssammlung (Seed)
- `supabase/migrations` – SQL-Migrationen inkl. Row Level Security
