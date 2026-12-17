-- Teil 3 / Phase 4: Umstieg leicht machen
--  * E-Mail-Adressen aus dem CSV-Import (nur für Trainer sichtbar)
--  * Kalender-Abo pro Team (ICS, geheimer Link)
--  * Teilbarer Link zum Trainingsplan (nur lesen)

-- ------------------------------------------------------------ Kontakte
-- Eigene Tabelle statt Spalte in players: Spieler sehen die Kaderliste, aber nicht die
-- E-Mail-Adressen der anderen.
create table player_contacts (
  player_id   uuid primary key references players (id) on delete cascade,
  email       text not null check (length(email) <= 254 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  created_at  timestamptz not null default now()
);
alter table player_contacts enable row level security;
create policy "Trainer verwalten Kontakte" on player_contacts
  for all to authenticated
  using (is_team_coach((select team_id from players where id = player_id)))
  with check (is_team_coach((select team_id from players where id = player_id)));

-- Beitritt per Teamcode übernimmt einen importierten Spieler ohne Konto, statt ein Duplikat
-- anzulegen: zuerst über die E-Mail aus dem Import, sonst über den Namen (nur bei eindeutigem Treffer).
create or replace function join_team(p_code text, p_first_name text, p_last_name text, p_role player_role)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_team uuid;
  v_player uuid;
  v_email text;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  if coalesce(trim(p_first_name), '') = '' then raise exception 'Vorname fehlt' using errcode = '22023'; end if;
  select id into v_team from teams where invite_code = upper(regexp_replace(p_code, '[[:space:]-]', '', 'g'));
  if v_team is null then raise exception 'Unbekannter Teamcode' using errcode = 'P0002'; end if;

  select id into v_player from players where team_id = v_team and user_id = auth.uid();
  if v_player is null then
    select lower(email) into v_email from auth.users where id = auth.uid();
    select p.id into v_player from players p join player_contacts c on c.player_id = p.id
     where p.team_id = v_team and p.user_id is null and v_email is not null and lower(c.email) = v_email
     limit 1;
  end if;
  if v_player is null then
    select min(id::text)::uuid into v_player from players
     where team_id = v_team and user_id is null and active
       and lower(trim(first_name)) = lower(trim(p_first_name))
       and lower(trim(last_name)) = lower(coalesce(trim(p_last_name), ''))
    having count(*) = 1;
  end if;

  if v_player is not null then
    update players set user_id = auth.uid(), active = true, first_name = trim(p_first_name),
      last_name = coalesce(trim(p_last_name), ''), role = p_role where id = v_player;
  else
    insert into players (team_id, user_id, first_name, last_name, role)
    values (v_team, auth.uid(), trim(p_first_name), coalesce(trim(p_last_name), ''), p_role)
    returning id into v_player;
  end if;
  return v_team;
end;
$$;
revoke execute on function join_team(text, text, text, player_role) from public, anon;
grant execute on function join_team(text, text, text, player_role) to authenticated;

-- ------------------------------------------------------------ Kalender-Abo
-- 32 Hex-Zeichen aus gen_random_uuid() (kryptografisch zufällig, 122 Bit).
alter table teams add column calendar_token text not null unique
  default replace(gen_random_uuid()::text, '-', '');

-- Öffentlich (ohne Login) über den geheimen Link abrufbar: nur Termindaten, keine Personen.
create or replace function team_calendar(p_token text)
returns table (
  team_name text, club_name text, timezone text,
  training_id uuid, training_date date, start_time time,
  ice_time_minutes smallint, focus training_focus, location text
)
language sql stable security definer set search_path = public as $$
  select t.name, t.club_name, t.timezone,
         tr.id, tr.training_date, tr.start_time, tr.ice_time_minutes, tr.focus, tr.location
  from teams t
  left join trainings tr on tr.team_id = t.id
    and tr.training_date between (now() at time zone t.timezone)::date - 60
                             and (now() at time zone t.timezone)::date + 400
  where length(coalesce(p_token, '')) >= 24 and t.calendar_token = p_token
  order by tr.training_date, tr.start_time;
$$;
revoke execute on function team_calendar(text) from public;
grant execute on function team_calendar(text) to anon, authenticated;

-- Neuer Link (alter Link funktioniert danach nicht mehr), nur Trainer.
create or replace function rotate_calendar_token(p_team uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_token text := replace(gen_random_uuid()::text, '-', '');
begin
  if not is_team_coach(p_team) then raise exception 'Nur Trainer dieses Teams' using errcode = '42501'; end if;
  update teams set calendar_token = v_token where id = p_team;
  return v_token;
end;
$$;
revoke execute on function rotate_calendar_token(uuid) from public, anon;
grant execute on function rotate_calendar_token(uuid) to authenticated;

-- ------------------------------------------------------------ Geteilter Plan
alter table training_plans add column share_token text unique;

create or replace function set_plan_share(p_training uuid, p_enabled boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_team uuid;
  v_token text;
begin
  select team_id into v_team from trainings where id = p_training;
  if v_team is null or not is_team_coach(v_team) then
    raise exception 'Nur Trainer dieses Teams' using errcode = '42501';
  end if;
  if p_enabled then
    update training_plans
       set share_token = coalesce(share_token, replace(gen_random_uuid()::text, '-', ''))
     where training_id = p_training
    returning share_token into v_token;
    if v_token is null then raise exception 'Bitte den Plan zuerst speichern' using errcode = '22023'; end if;
  else
    update training_plans set share_token = null where training_id = p_training;
  end if;
  return v_token;
end;
$$;
revoke execute on function set_plan_share(uuid, boolean) from public, anon;
grant execute on function set_plan_share(uuid, boolean) to authenticated;

-- Öffentlich über den geheimen Link: Plan mit Übungen, ohne Personen.
create or replace function shared_plan(p_token text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'team_name', t.name,
    'club_name', t.club_name,
    'timezone', t.timezone,
    'training', json_build_object(
      'id', tr.id, 'training_date', tr.training_date, 'start_time', tr.start_time,
      'ice_time_minutes', tr.ice_time_minutes, 'focus', tr.focus, 'location', tr.location),
    'plan', json_build_object(
      'ice_time_minutes', p.ice_time_minutes, 'focus', p.focus,
      'field_players', p.field_players, 'goalies', p.goalies, 'updated_at', p.updated_at),
    'items', coalesce((
      select json_agg(json_build_object(
        'exercise_id', e.id, 'name', e.name, 'description', e.description, 'category', e.category,
        'area', e.area, 'intensity', e.intensity, 'start_minute', i.start_minute,
        'duration_minutes', i.duration_minutes) order by i.position)
      from training_plan_items i join exercises e on e.id = i.exercise_id
      where i.plan_id = p.id), '[]'::json)
  )
  from training_plans p
  join trainings tr on tr.id = p.training_id
  join teams t on t.id = tr.team_id
  where length(coalesce(p_token, '')) >= 24 and p.share_token = p_token;
$$;
revoke execute on function shared_plan(text) from public;
grant execute on function shared_plan(text) to anon, authenticated;

-- ------------------------------------------------------------ Statusseite
create or replace function app_health()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'schema', '20261221',
    'global_exercises', (select count(*) from exercises where team_id is null),
    'templates_table', to_regclass('public.plan_templates') is not null
  );
$$;
