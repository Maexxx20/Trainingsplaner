-- Beispiel: Demo-Team in Supabase anlegen.
-- 1. In Supabase unter Authentication > Users einen Trainer und ggf. Spieler anlegen.
-- 2. Die UUIDs unten ersetzen und das Skript im SQL Editor ausführen.

with t as (
  insert into teams (name, club_name, coach_id)
  values ('Senioren 1', 'EHC Demo', '00000000-0000-0000-0000-000000000001') -- UUID des Trainers
  returning id
)
insert into players (team_id, user_id, first_name, last_name, role, jersey_number)
select t.id, p.user_id, p.first_name, p.last_name, p.role::player_role, p.jersey
from t, (values
  ('00000000-0000-0000-0000-000000000002'::uuid, 'Luca', 'Brunner', 'goalie', 1),  -- Spieler mit Konto
  (null::uuid, 'Jonas', 'Meier', 'skater', 4),                                     -- Spieler ohne Konto
  (null::uuid, 'Elias', 'Keller', 'skater', 5)
) as p(user_id, first_name, last_name, role, jersey);
