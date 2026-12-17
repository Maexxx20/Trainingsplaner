-- Onboarding: mehrere Trainer pro Team, Einladungscodes, Beitritt, wiederkehrende Trainings,
-- Spieler entfernen (inaktiv), eigene Übungen pro Team.

-- ---------------------------------------------------------------------------
-- Einladungscodes
-- ---------------------------------------------------------------------------
-- Kurzer, gut lesbarer Code ohne verwechselbare Zeichen (0/O, 1/I/L)
create or replace function generate_code(len int)
returns text language plpgsql volatile as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  result text := '';
begin
  for i in 1..len loop
    result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return result;
end;
$$;

alter table teams add column invite_code text unique default generate_code(6);
update teams set invite_code = generate_code(6) where invite_code is null;
alter table teams alter column invite_code set not null;

-- Der Trainer-Einladungscode ist geheimer als der Spielercode: eigene Tabelle, nur für Trainer lesbar.
create table team_secrets (
  team_id            uuid primary key references teams (id) on delete cascade,
  coach_invite_code  text not null unique default generate_code(12)
);
insert into team_secrets (team_id) select id from teams;

-- ---------------------------------------------------------------------------
-- Mehrere Trainer pro Team. teams.coach_id bleibt der Besitzer (Ersteller) des Teams.
-- ---------------------------------------------------------------------------
create table team_coaches (
  team_id       uuid not null references teams (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  display_name  text not null default 'Trainer',
  created_at    timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index team_coaches_user_idx on team_coaches (user_id);
insert into team_coaches (team_id, user_id) select id, coach_id from teams;

-- Neues Team: Besitzer automatisch als Trainer eintragen und Trainer-Code anlegen
create or replace function on_team_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into team_coaches (team_id, user_id, display_name)
  values (new.id, new.coach_id, coalesce(
    (select raw_user_meta_data ->> 'name' from auth.users where id = new.coach_id), 'Trainer'))
  on conflict do nothing;
  insert into team_secrets (team_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
create trigger teams_after_insert after insert on teams
  for each row execute function on_team_created();

-- ---------------------------------------------------------------------------
-- Rechte-Hilfsfunktionen neu: Trainer = Eintrag in team_coaches; Spieler nur, wenn aktiv
-- ---------------------------------------------------------------------------
create or replace function is_team_coach(p_team_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_coaches where team_id = p_team_id and user_id = auth.uid());
$$;

create or replace function is_team_owner(p_team_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from teams where id = p_team_id and coach_id = auth.uid());
$$;

create or replace function is_team_member(p_team_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select is_team_coach(p_team_id)
      or exists (select 1 from players where team_id = p_team_id and user_id = auth.uid() and active);
$$;

create or replace function is_own_player(p_player_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from players where id = p_player_id and user_id = auth.uid() and active);
$$;

-- Teams: Trainer (nicht nur Besitzer) dürfen bearbeiten; löschen nur der Besitzer
drop policy "Trainer bearbeitet sein Team" on teams;
create policy "Trainer bearbeitet sein Team" on teams
  for update to authenticated using (is_team_coach(id)) with check (is_team_coach(id));

-- team_coaches
alter table team_coaches enable row level security;
create policy "Mitglieder sehen Trainer" on team_coaches
  for select to authenticated using (is_team_member(team_id));
create policy "Besitzer entfernt Trainer" on team_coaches
  for delete to authenticated using (is_team_owner(team_id) and user_id <> auth.uid());
create policy "Trainer ändert eigenen Namen" on team_coaches
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Einfügen nur über join_team_as_coach() bzw. den Trigger

-- team_secrets
alter table team_secrets enable row level security;
create policy "Trainer sehen Trainer-Code" on team_secrets
  for select to authenticated using (is_team_coach(team_id));
create policy "Trainer erneuern Trainer-Code" on team_secrets
  for update to authenticated using (is_team_coach(team_id)) with check (is_team_coach(team_id));

-- ---------------------------------------------------------------------------
-- Beitreten
-- ---------------------------------------------------------------------------
-- Teamname zu einem Spielercode anzeigen (auch vor dem Login)
create or replace function team_preview(p_code text)
returns table (team_id uuid, name text, club_name text)
language sql stable security definer set search_path = public as $$
  select id, name, club_name from teams where invite_code = upper(regexp_replace(p_code, '[[:space:]-]', '', 'g'));
$$;
grant execute on function team_preview(text) to anon, authenticated;

-- Spieler tritt mit Code bei: Name + Rolle, fertig
create or replace function join_team(p_code text, p_first_name text, p_last_name text, p_role player_role)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_team uuid;
  v_player uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  if coalesce(trim(p_first_name), '') = '' then raise exception 'Vorname fehlt' using errcode = '22023'; end if;
  select id into v_team from teams where invite_code = upper(regexp_replace(p_code, '[[:space:]-]', '', 'g'));
  if v_team is null then raise exception 'Unbekannter Teamcode' using errcode = 'P0002'; end if;

  select id into v_player from players where team_id = v_team and user_id = auth.uid();
  if v_player is not null then
    update players set active = true, first_name = trim(p_first_name), last_name = coalesce(trim(p_last_name), ''),
      role = p_role where id = v_player;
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

-- Zweiter Trainer tritt mit dem geheimen Trainer-Code bei
create or replace function join_team_as_coach(p_code text, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  select team_id into v_team from team_secrets where coach_invite_code = upper(regexp_replace(p_code, '[[:space:]-]', '', 'g'));
  if v_team is null then raise exception 'Unbekannter Trainer-Code' using errcode = 'P0002'; end if;
  insert into team_coaches (team_id, user_id, display_name)
  values (v_team, auth.uid(), coalesce(nullif(trim(p_display_name), ''), 'Trainer'))
  on conflict (team_id, user_id) do update set display_name = excluded.display_name;
  return v_team;
end;
$$;
revoke execute on function join_team_as_coach(text, text) from public, anon;
grant execute on function join_team_as_coach(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Wiederkehrende Trainings: Serien-ID, alle Termine werden als einzelne Zeilen angelegt
-- ---------------------------------------------------------------------------
alter table trainings add column series_id uuid;
create index trainings_series_idx on trainings (series_id);

-- ---------------------------------------------------------------------------
-- Statistik/Spieler-Listen: inaktive Spieler bleiben für die Historie erhalten
-- ---------------------------------------------------------------------------
create index players_team_active_idx on players (team_id, active);

-- ---------------------------------------------------------------------------
-- Team erstellen (Trainer-Onboarding)
-- ---------------------------------------------------------------------------
create or replace function create_team(p_name text, p_club_name text, p_coach_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Teamname fehlt' using errcode = '22023'; end if;
  insert into teams (name, club_name, coach_id)
  values (trim(p_name), nullif(trim(p_club_name), ''), auth.uid())
  returning id into v_team;
  update team_coaches set display_name = coalesce(nullif(trim(p_coach_name), ''), display_name)
  where team_id = v_team and user_id = auth.uid();
  return v_team;
end;
$$;
revoke execute on function create_team(text, text, text) from public, anon;
grant execute on function create_team(text, text, text) to authenticated;
