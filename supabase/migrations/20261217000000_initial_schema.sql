-- Eishockey-Trainingsplaner: initiales Datenmodell
-- Tabellen: teams, players, trainings, attendance, exercises, training_plans, training_plan_items
-- Row Level Security:
--   * Der Trainer (teams.coach_id) verwaltet sein Team vollstaendig.
--   * Spieler sehen ihr Team (Spieler, Trainings, Anmeldungen, Plaene)
--     und setzen nur ihre eigene Anmeldung, und nur bis 2 Stunden vor Trainingsbeginn.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Aufzaehlungstypen
-- ---------------------------------------------------------------------------
create type player_role as enum ('skater', 'goalie');
create type attendance_status as enum ('yes', 'no');
create type training_focus as enum (
  'passing',        -- Passspiel
  'buildup',        -- Spielaufbau
  'shooting',       -- Abschluss
  'special_teams',  -- Powerplay / Boxplay
  'skating',        -- Skating
  'goalie',         -- Goalie-lastig
  'mixed'           -- gemischt
);
create type exercise_category as enum ('warmup', 'main', 'game', 'cooldown');
create type ice_area as enum ('full', 'half', 'third', 'zone');

-- ---------------------------------------------------------------------------
-- Tabellen
-- ---------------------------------------------------------------------------
create table teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  club_name   text,
  coach_id    uuid not null references auth.users (id) on delete restrict,
  timezone    text not null default 'Europe/Zurich',
  created_at  timestamptz not null default now()
);

create table players (
  id             uuid primary key default gen_random_uuid(),
  team_id        uuid not null references teams (id) on delete cascade,
  user_id        uuid references auth.users (id) on delete set null,
  first_name     text not null,
  last_name      text not null,
  role           player_role not null default 'skater',
  jersey_number  smallint check (jersey_number between 0 and 99),
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  unique (team_id, user_id)
);
create index players_team_idx on players (team_id);
create index players_user_idx on players (user_id);

create table trainings (
  id                uuid primary key default gen_random_uuid(),
  team_id           uuid not null references teams (id) on delete cascade,
  training_date     date not null,
  start_time        time not null,
  ice_time_minutes  smallint not null check (ice_time_minutes between 15 and 180),
  focus             training_focus not null default 'mixed',
  location          text,
  notes             text,
  created_at        timestamptz not null default now()
);
create index trainings_team_date_idx on trainings (team_id, training_date);

create table attendance (
  id           uuid primary key default gen_random_uuid(),
  training_id  uuid not null references trainings (id) on delete cascade,
  player_id    uuid not null references players (id) on delete cascade,
  status       attendance_status not null,
  updated_at   timestamptz not null default now(),
  unique (training_id, player_id)
);
create index attendance_training_idx on attendance (training_id);

-- Uebungen: team_id null = globale Uebungssammlung (fuer alle lesbar),
-- sonst eigene Uebung eines Teams.
create table exercises (
  id                text primary key,
  team_id           uuid references teams (id) on delete cascade,
  name              text not null,
  description       text not null,
  focus             training_focus[] not null default '{}',
  category          exercise_category not null,
  min_players       smallint not null check (min_players >= 1),
  max_players       smallint not null,
  goalies_required  smallint not null default 0 check (goalies_required between 0 and 2),
  duration_min      smallint not null check (duration_min >= 1),
  duration_max      smallint not null,
  intensity         smallint not null check (intensity between 1 and 3),
  area              ice_area not null,
  family            text,             -- aehnliche Uebungen (z. B. Penalty-Varianten) nicht im selben Plan
  created_at        timestamptz not null default now(),
  check (max_players >= min_players),
  check (duration_max >= duration_min)
);

create table training_plans (
  id                uuid primary key default gen_random_uuid(),
  training_id       uuid not null unique references trainings (id) on delete cascade,
  ice_time_minutes  smallint not null,
  focus             training_focus not null,
  field_players     smallint not null,
  goalies           smallint not null,
  seed              integer,
  generator         text not null default 'rule-based',
  created_by        uuid references auth.users (id) on delete set null,
  updated_at        timestamptz not null default now()
);

create table training_plan_items (
  id                uuid primary key default gen_random_uuid(),
  plan_id           uuid not null references training_plans (id) on delete cascade,
  position          smallint not null,
  exercise_id       text not null references exercises (id) on delete restrict,
  start_minute      smallint not null,
  duration_minutes  smallint not null check (duration_minutes > 0),
  notes             text,
  unique (plan_id, position)
);

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen (security definer, damit die Policies nicht rekursiv werden)
-- ---------------------------------------------------------------------------
create or replace function is_team_coach(p_team_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from teams where id = p_team_id and coach_id = auth.uid());
$$;

create or replace function is_team_member(p_team_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select is_team_coach(p_team_id)
      or exists (select 1 from players where team_id = p_team_id and user_id = auth.uid());
$$;

-- Trainingsbeginn als Zeitpunkt (Datum + Startzeit in der Zeitzone des Teams)
create or replace function training_starts_at(p_training_id uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select (t.training_date + t.start_time) at time zone tm.timezone
  from trainings t join teams tm on tm.id = t.team_id
  where t.id = p_training_id;
$$;

-- Anmeldeschluss: 2 Stunden vor Trainingsbeginn
create or replace function attendance_open(p_training_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select now() < training_starts_at(p_training_id) - interval '2 hours';
$$;

create or replace function team_of_training(p_training_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select team_id from trainings where id = p_training_id;
$$;

create or replace function team_of_plan(p_plan_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select t.team_id from training_plans p join trainings t on t.id = p.training_id where p.id = p_plan_id;
$$;

create or replace function is_own_player(p_player_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from players where id = p_player_id and user_id = auth.uid());
$$;

-- updated_at automatisch setzen
create or replace function touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger attendance_touch before update on attendance
  for each row execute function touch_updated_at();
create trigger training_plans_touch before update on training_plans
  for each row execute function touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table teams               enable row level security;
alter table players             enable row level security;
alter table trainings           enable row level security;
alter table attendance          enable row level security;
alter table exercises           enable row level security;
alter table training_plans      enable row level security;
alter table training_plan_items enable row level security;

-- teams
create policy "Mitglieder sehen ihr Team" on teams
  for select to authenticated using (is_team_member(id));
create policy "Trainer legt eigenes Team an" on teams
  for insert to authenticated with check (coach_id = auth.uid());
create policy "Trainer bearbeitet sein Team" on teams
  for update to authenticated using (coach_id = auth.uid()) with check (coach_id = auth.uid());
create policy "Trainer loescht sein Team" on teams
  for delete to authenticated using (coach_id = auth.uid());

-- players
create policy "Mitglieder sehen Spieler ihres Teams" on players
  for select to authenticated using (is_team_member(team_id));
create policy "Trainer verwaltet Spieler" on players
  for all to authenticated using (is_team_coach(team_id)) with check (is_team_coach(team_id));

-- trainings
create policy "Mitglieder sehen Trainings" on trainings
  for select to authenticated using (is_team_member(team_id));
create policy "Trainer verwaltet Trainings" on trainings
  for all to authenticated using (is_team_coach(team_id)) with check (is_team_coach(team_id));

-- attendance
create policy "Mitglieder sehen Anmeldungen" on attendance
  for select to authenticated using (is_team_member(team_of_training(training_id)));
create policy "Spieler meldet sich selbst an" on attendance
  for insert to authenticated
  with check (is_own_player(player_id) and attendance_open(training_id)
              and is_team_member(team_of_training(training_id)));
create policy "Spieler aendert eigene Anmeldung" on attendance
  for update to authenticated
  using (is_own_player(player_id) and attendance_open(training_id))
  with check (is_own_player(player_id) and attendance_open(training_id));
create policy "Trainer verwaltet Anmeldungen" on attendance
  for all to authenticated
  using (is_team_coach(team_of_training(training_id)))
  with check (is_team_coach(team_of_training(training_id)));

-- exercises
create policy "Globale und eigene Uebungen lesen" on exercises
  for select to authenticated using (team_id is null or is_team_member(team_id));
create policy "Trainer verwaltet eigene Uebungen" on exercises
  for all to authenticated
  using (team_id is not null and is_team_coach(team_id))
  with check (team_id is not null and is_team_coach(team_id));

-- training_plans
create policy "Mitglieder sehen Plaene" on training_plans
  for select to authenticated using (is_team_member(team_of_training(training_id)));
create policy "Trainer verwaltet Plaene" on training_plans
  for all to authenticated
  using (is_team_coach(team_of_training(training_id)))
  with check (is_team_coach(team_of_training(training_id)));

-- training_plan_items
create policy "Mitglieder sehen Planeintraege" on training_plan_items
  for select to authenticated using (is_team_member(team_of_plan(plan_id)));
create policy "Trainer verwaltet Planeintraege" on training_plan_items
  for all to authenticated
  using (is_team_coach(team_of_plan(plan_id)))
  with check (is_team_coach(team_of_plan(plan_id)));
