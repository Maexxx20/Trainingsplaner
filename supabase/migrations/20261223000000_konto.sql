-- Teil 3 / Phase 6: Konto löschen, Daten exportieren, Sicherheit
--  * Längenbegrenzungen als zweite Verteidigungslinie (die App prüft bereits)
--  * Rate-Limit für Teamcodes in der Datenbank (wirkt auch bei direkten API-Aufrufen)
--  * export_my_data(): alle eigenen Daten als JSON
--  * delete_my_account(): Konto und eigene Daten löschen

-- ------------------------------------------------------------ Längen
alter table teams add constraint teams_name_len check (length(name) between 1 and 80);
alter table teams add constraint teams_club_len check (club_name is null or length(club_name) <= 100);
alter table players add constraint players_first_len check (length(first_name) between 1 and 60);
alter table players add constraint players_last_len check (length(last_name) <= 60);
alter table trainings add constraint trainings_location_len check (location is null or length(location) <= 120);
alter table trainings add constraint trainings_notes_len check (notes is null or length(notes) <= 1000);
alter table team_coaches add constraint team_coaches_name_len check (length(display_name) between 1 and 60);

-- ------------------------------------------------------------ Rate-Limit
create table rate_limit_hits (
  bucket   text not null,
  subject  text not null,
  hit_at   timestamptz not null default now()
);
create index rate_limit_hits_key_idx on rate_limit_hits (bucket, subject, hit_at);
alter table rate_limit_hits enable row level security; -- keine Policies: nur über Funktionen

create or replace function rate_limit_check(p_bucket text, p_subject text, p_max int, p_window interval)
returns void language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  delete from rate_limit_hits where bucket = p_bucket and subject = p_subject and hit_at < now() - p_window;
  select count(*) into v_count from rate_limit_hits where bucket = p_bucket and subject = p_subject;
  if v_count >= p_max then
    raise exception 'Zu viele Versuche. Bitte in ein paar Minuten nochmals.' using errcode = 'P0429';
  end if;
  insert into rate_limit_hits (bucket, subject) values (p_bucket, p_subject);
  -- gelegentlich aufräumen
  if random() < 0.01 then delete from rate_limit_hits where hit_at < now() - interval '1 day'; end if;
end;
$$;
revoke execute on function rate_limit_check(text, text, int, interval) from public, anon, authenticated;

-- Aufrufer: Konto, sonst IP aus den Request-Headern (direkte API-Aufrufe), sonst «anon»
create or replace function rate_limit_subject()
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    auth.uid()::text,
    nullif(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1), ''),
    'anon');
$$;
revoke execute on function rate_limit_subject() from public, anon, authenticated;

-- Teamcode-Vorschau: grosszügig (die App-Server teilen sich eine IP), verhindert aber Durchprobieren
create or replace function team_preview(p_code text)
returns table (team_id uuid, name text, club_name text)
language plpgsql volatile security definer set search_path = public as $$
begin
  perform rate_limit_check('team_preview', rate_limit_subject(), case when auth.uid() is null then 300 else 30 end, interval '10 minutes');
  return query
    select t.id, t.name, t.club_name from teams t
    where t.invite_code = upper(regexp_replace(left(p_code, 40), '[[:space:]-]', '', 'g'));
end;
$$;
grant execute on function team_preview(text) to anon, authenticated;

create or replace function join_team(p_code text, p_first_name text, p_last_name text, p_role player_role)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_team uuid;
  v_player uuid;
  v_email text;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  perform rate_limit_check('join', auth.uid()::text, 20, interval '10 minutes');
  if coalesce(trim(p_first_name), '') = '' then raise exception 'Vorname fehlt' using errcode = '22023'; end if;
  select id into v_team from teams where invite_code = upper(regexp_replace(left(p_code, 40), '[[:space:]-]', '', 'g'));
  -- Unbekannter Code: null statt Fehler, damit der Fehlversuch im Rate-Limit gezählt bleibt
  -- (ein Fehler würde die Zählung mit zurückrollen)
  if v_team is null then return null; end if;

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

create or replace function join_team_as_coach(p_code text, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  perform rate_limit_check('join', auth.uid()::text, 20, interval '10 minutes');
  select team_id into v_team from team_secrets where coach_invite_code = upper(regexp_replace(left(p_code, 40), '[[:space:]-]', '', 'g'));
  if v_team is null then return null; end if; -- siehe join_team
  insert into team_coaches (team_id, user_id, display_name)
  values (v_team, auth.uid(), coalesce(nullif(left(trim(p_display_name), 60), ''), 'Trainer'))
  on conflict (team_id, user_id) do update set display_name = excluded.display_name;
  return v_team;
end;
$$;

-- ------------------------------------------------------------ Datenexport
create or replace function export_my_data()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'exported_at', now(),
    'hinweis', 'Alle Daten, die Eistraining zu deinem Konto gespeichert hat (Art. 25 und 28 revDSG).',
    'account', (select json_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at)
                from auth.users u where u.id = auth.uid()),
    'subscription', (select json_build_object('plan', s.plan, 'status', s.status, 'current_period_end', s.current_period_end)
                     from subscriptions s where s.user_id = auth.uid()),
    'as_player', coalesce((
      select json_agg(json_build_object(
        'team', t.name, 'club', t.club_name,
        'first_name', p.first_name, 'last_name', p.last_name, 'role', p.role,
        'jersey_number', p.jersey_number, 'active', p.active, 'joined_at', p.created_at,
        'attendance', coalesce((
          select json_agg(json_build_object('training_date', tr.training_date, 'start_time', tr.start_time,
                                            'status', a.status, 'updated_at', a.updated_at) order by tr.training_date)
          from attendance a join trainings tr on tr.id = a.training_id where a.player_id = p.id), '[]'::json)))
      from players p join teams t on t.id = p.team_id where p.user_id = auth.uid()), '[]'::json),
    'as_coach', coalesce((
      select json_agg(json_build_object(
        'team', json_build_object('name', t.name, 'club', t.club_name, 'timezone', t.timezone, 'created_at', t.created_at),
        'display_name', c.display_name,
        'is_owner', t.coach_id = auth.uid(),
        'players', coalesce((
          select json_agg(json_build_object('first_name', p.first_name, 'last_name', p.last_name, 'role', p.role,
                                            'jersey_number', p.jersey_number, 'active', p.active,
                                            'email', (select pc.email from player_contacts pc where pc.player_id = p.id))
                          order by p.last_name, p.first_name)
          from players p where p.team_id = t.id), '[]'::json),
        'trainings', coalesce((
          select json_agg(json_build_object(
            'date', tr.training_date, 'start_time', tr.start_time, 'ice_time_minutes', tr.ice_time_minutes,
            'focus', tr.focus, 'location', tr.location, 'notes', tr.notes,
            'attendance', coalesce((
              select json_agg(json_build_object('player', p.first_name || ' ' || p.last_name, 'status', a.status))
              from attendance a join players p on p.id = a.player_id where a.training_id = tr.id), '[]'::json),
            'plan', (select json_build_object('focus', pl.focus, 'ice_time_minutes', pl.ice_time_minutes,
                       'items', (select json_agg(json_build_object('exercise_id', i.exercise_id, 'start_minute', i.start_minute,
                                                                   'duration_minutes', i.duration_minutes) order by i.position)
                                 from training_plan_items i where i.plan_id = pl.id))
                     from training_plans pl where pl.training_id = tr.id))
            order by tr.training_date)
          from trainings tr where tr.team_id = t.id), '[]'::json),
        'templates', coalesce((
          select json_agg(json_build_object('name', pt.name, 'focus', pt.focus, 'ice_time_minutes', pt.ice_time_minutes, 'items', pt.items))
          from plan_templates pt where pt.team_id = t.id), '[]'::json),
        'own_exercises', coalesce((
          select json_agg(json_build_object('name', e.name, 'description', e.description, 'category', e.category))
          from exercises e where e.team_id = t.id), '[]'::json)))
      from team_coaches c join teams t on t.id = c.team_id where c.user_id = auth.uid()), '[]'::json)
  )
  where auth.uid() is not null;
$$;
revoke execute on function export_my_data() from public, anon;
grant execute on function export_my_data() to authenticated;

-- ------------------------------------------------------------ Konto löschen
-- Eigene Teams: gehen an den nächsten Trainer über; ohne weiteren Trainer wird das Team mit allen
-- Trainings, Plänen und Spielerdaten gelöscht. Spielereinträge des Kontos werden gelöscht
-- (mit Anmeldungen). Zuletzt das Konto selbst (Abo, Sitzungen folgen per Kaskade).
create or replace function delete_my_account()
returns json language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_next uuid;
  v_deleted_teams int := 0;
  v_transferred int := 0;
  v_players int;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  for r in select id from teams where coach_id = auth.uid() loop
    select user_id into v_next from team_coaches
     where team_id = r.id and user_id <> auth.uid() order by created_at limit 1;
    if v_next is not null then
      update teams set coach_id = v_next where id = r.id;
      v_transferred := v_transferred + 1;
    else
      delete from teams where id = r.id;
      v_deleted_teams := v_deleted_teams + 1;
    end if;
  end loop;
  delete from team_coaches where user_id = auth.uid();
  delete from players where user_id = auth.uid();
  get diagnostics v_players = row_count;
  delete from rate_limit_hits where subject = auth.uid()::text;
  delete from auth.users where id = auth.uid();
  return json_build_object('deleted_teams', v_deleted_teams, 'transferred_teams', v_transferred, 'deleted_player_entries', v_players);
end;
$$;
revoke execute on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;

-- ------------------------------------------------------------ Statusseite
create or replace function app_health()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'schema', '20261223',
    'global_exercises', (select count(*) from exercises where team_id is null),
    'templates_table', to_regclass('public.plan_templates') is not null
  );
$$;
