// Erzeugt supabase/seed.sql aus data/exercises.ts
// Aufruf: npm run seed:sql
import { writeFileSync } from "node:fs";
import { EXERCISES } from "../data/exercises.ts";

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

const rows = EXERCISES.map(
  (e) =>
    `  (${q(e.id)}, null, ${q(e.name)}, ${q(e.description)}, ` +
    `array[${e.focus.map(q).join(", ")}]::training_focus[], ${q(e.category)}, ${e.minPlayers}, ${e.maxPlayers}, ` +
    `${e.goalies}, ${e.durationMin}, ${e.durationMax}, ${e.intensity}, ${q(e.area)}, ${e.family ? q(e.family) : "null"})`,
);

const sql = `-- Automatisch erzeugt aus data/exercises.ts (npm run seed:sql). Nicht von Hand bearbeiten.
insert into exercises
  (id, team_id, name, description, focus, category, min_players, max_players,
   goalies_required, duration_min, duration_max, intensity, area, family)
values
${rows.join(",\n")}
on conflict (id) do update set
  name = excluded.name, description = excluded.description, focus = excluded.focus,
  category = excluded.category, min_players = excluded.min_players, max_players = excluded.max_players,
  goalies_required = excluded.goalies_required, duration_min = excluded.duration_min,
  duration_max = excluded.duration_max, intensity = excluded.intensity, area = excluded.area,
  family = excluded.family;
`;

writeFileSync(new URL("../supabase/seed.sql", import.meta.url), sql);
console.log(`supabase/seed.sql mit ${EXERCISES.length} Übungen geschrieben.`);
