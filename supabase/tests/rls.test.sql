-- RLS-Tests (pgTAP). Ausführen mit: npx supabase test db
-- Zwei Teams (A und B), je ein Trainer und Spieler. Alles läuft in einer Transaktion
-- und wird am Ende zurückgerollt.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(30);

-- ---------------------------------------------------------------- Hilfen
create or replace function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create or replace function pg_temp.logout() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

create or replace function pg_temp.affected(stmt text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------- Testdaten (als Superuser)
insert into auth.users (id, email, aud, role) values
  ('a0000000-0000-0000-0000-00000000000c', 'coach-a@test.local', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-000000000001', 'player-a1@test.local', 'authenticated', 'authenticated'),
  ('b0000000-0000-0000-0000-00000000000c', 'coach-b@test.local', 'authenticated', 'authenticated'),
  ('b0000000-0000-0000-0000-000000000001', 'player-b1@test.local', 'authenticated', 'authenticated');

insert into teams (id, name, coach_id) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Team A', 'a0000000-0000-0000-0000-00000000000c'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'Team B', 'b0000000-0000-0000-0000-00000000000c');

insert into players (id, team_id, user_id, first_name, last_name, role) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000001', 'Anna', 'A', 'skater'),
  ('aaaaaaaa-0000-0000-0000-0000000000a2', 'aaaaaaaa-0000-0000-0000-000000000000', null, 'Andi', 'A', 'goalie'),
  ('bbbbbbbb-0000-0000-0000-0000000000b1', 'bbbbbbbb-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000001', 'Ben', 'B', 'skater');

-- offenes Training (in 3 Tagen) und gesperrtes Training (beginnt in 1 Stunde)
insert into trainings (id, team_id, training_date, start_time, ice_time_minutes, focus) values
  ('aaaaaaaa-0000-0000-0000-00000000f001', 'aaaaaaaa-0000-0000-0000-000000000000',
     ((now() at time zone 'Europe/Zurich') + interval '3 days')::date, '20:00', 60, 'mixed'),
  ('aaaaaaaa-0000-0000-0000-00000000f002', 'aaaaaaaa-0000-0000-0000-000000000000',
     ((now() + interval '1 hour') at time zone 'Europe/Zurich')::date,
     ((now() + interval '1 hour') at time zone 'Europe/Zurich')::time, 60, 'mixed'),
  ('bbbbbbbb-0000-0000-0000-00000000f001', 'bbbbbbbb-0000-0000-0000-000000000000',
     ((now() at time zone 'Europe/Zurich') + interval '3 days')::date, '20:00', 60, 'mixed');

insert into attendance (training_id, player_id, status) values
  ('aaaaaaaa-0000-0000-0000-00000000f002', 'aaaaaaaa-0000-0000-0000-0000000000a1', 'yes'),
  ('bbbbbbbb-0000-0000-0000-00000000f001', 'bbbbbbbb-0000-0000-0000-0000000000b1', 'yes');

insert into training_plans (id, training_id, ice_time_minutes, focus, field_players, goalies) values
  ('aaaaaaaa-0000-0000-0000-0000000000e1', 'aaaaaaaa-0000-0000-0000-00000000f001', 60, 'mixed', 10, 1);


-- ================================================================ Anonym
select pg_temp.logout();
set local role anon;
select is((select count(*) from teams), 0::bigint, 'Anonym sieht keine Teams');
select is((select count(*) from players), 0::bigint, 'Anonym sieht keine Spieler');
select is((select count(*) from exercises), 0::bigint, 'Anonym sieht keine Übungen');
reset role;

-- ================================================================ Spieler A1
select pg_temp.login('a0000000-0000-0000-0000-000000000001');

select is((select count(*) from teams), 1::bigint, 'Spieler sieht nur sein Team');
select is((select count(*) from players where team_id = 'bbbbbbbb-0000-0000-0000-000000000000'), 0::bigint,
  'Spieler sieht keine Spieler eines fremden Teams');
select is((select count(*) from players), 2::bigint, 'Spieler sieht die Spieler seines Teams');
select is((select count(*) from trainings), 2::bigint, 'Spieler sieht nur Trainings seines Teams');
select is((select count(*) from attendance where training_id = 'bbbbbbbb-0000-0000-0000-00000000f001'), 0::bigint,
  'Spieler sieht keine Anmeldungen eines fremden Teams');
select is((select count(*) from training_plans), 1::bigint, 'Spieler sieht den Plan seines Teams');
select ok((select count(*) from exercises) >= 60, 'Spieler sieht die globale Übungssammlung');

select lives_ok($$ insert into attendance (training_id, player_id, status)
  values ('aaaaaaaa-0000-0000-0000-00000000f001', 'aaaaaaaa-0000-0000-0000-0000000000a1', 'yes') $$,
  'Spieler meldet sich selbst für ein offenes Training an');
select lives_ok($$ update attendance set status = 'no'
  where training_id = 'aaaaaaaa-0000-0000-0000-00000000f001' and player_id = 'aaaaaaaa-0000-0000-0000-0000000000a1' $$,
  'Spieler meldet sich selbst ab');
select is((select status::text from attendance where training_id = 'aaaaaaaa-0000-0000-0000-00000000f001'
  and player_id = 'aaaaaaaa-0000-0000-0000-0000000000a1'), 'no', 'Abmeldung ist gespeichert');

select throws_ok($$ insert into attendance (training_id, player_id, status)
  values ('aaaaaaaa-0000-0000-0000-00000000f001', 'aaaaaaaa-0000-0000-0000-0000000000a2', 'yes') $$,
  '42501', null, 'Spieler kann keinen Mitspieler anmelden');
select throws_ok($$ insert into attendance (training_id, player_id, status)
  values ('bbbbbbbb-0000-0000-0000-00000000f001', 'aaaaaaaa-0000-0000-0000-0000000000a1', 'yes') $$,
  '42501', null, 'Spieler kann sich nicht für ein fremdes Team anmelden');

select is(pg_temp.affected($q$update attendance set status = 'no'
  where training_id = 'aaaaaaaa-0000-0000-0000-00000000f002'
    and player_id = 'aaaaaaaa-0000-0000-0000-0000000000a1'$q$),
  0::bigint, 'Nach Anmeldeschluss kann der Spieler nichts mehr ändern');
select throws_ok($$ insert into attendance (training_id, player_id, status)
  values ('aaaaaaaa-0000-0000-0000-00000000f002', 'aaaaaaaa-0000-0000-0000-0000000000a2', 'yes') $$,
  '42501', null, 'Nach Anmeldeschluss keine neue Anmeldung');

select throws_ok($$ insert into trainings (team_id, training_date, start_time, ice_time_minutes)
  values ('aaaaaaaa-0000-0000-0000-000000000000', current_date + 10, '20:00', 60) $$,
  '42501', null, 'Spieler kann keine Trainings anlegen');
select is(pg_temp.affected($q$update players set last_name = 'X'$q$), 0::bigint,
  'Spieler kann Spieler nicht bearbeiten');
select is(pg_temp.affected($q$update training_plans set goalies = 3$q$), 0::bigint,
  'Spieler kann Pläne nicht ändern');

-- ================================================================ Trainer A
select pg_temp.login('a0000000-0000-0000-0000-00000000000c');

select is((select count(*) from teams), 1::bigint, 'Trainer sieht nur sein Team');
select is((select count(*) from trainings where team_id = 'bbbbbbbb-0000-0000-0000-000000000000'), 0::bigint,
  'Trainer sieht keine Trainings eines fremden Teams');
select lives_ok($$ insert into trainings (team_id, training_date, start_time, ice_time_minutes)
  values ('aaaaaaaa-0000-0000-0000-000000000000', current_date + 10, '20:00', 60) $$,
  'Trainer legt Training im eigenen Team an');
select throws_ok($$ insert into trainings (team_id, training_date, start_time, ice_time_minutes)
  values ('bbbbbbbb-0000-0000-0000-000000000000', current_date + 10, '20:00', 60) $$,
  '42501', null, 'Trainer kann kein Training im fremden Team anlegen');
select lives_ok($$ insert into attendance (training_id, player_id, status)
  values ('aaaaaaaa-0000-0000-0000-00000000f002', 'aaaaaaaa-0000-0000-0000-0000000000a2', 'yes') $$,
  'Trainer darf auch nach Anmeldeschluss korrigieren');
select is(pg_temp.affected($q$update players set last_name = 'X' where team_id = 'bbbbbbbb-0000-0000-0000-000000000000'$q$), 0::bigint, 'Trainer kann fremde Spieler nicht ändern');
select throws_ok($$ insert into players (team_id, first_name, last_name)
  values ('bbbbbbbb-0000-0000-0000-000000000000', 'Fremd', 'Spieler') $$,
  '42501', null, 'Trainer kann keine Spieler in fremdes Team einfügen');
select is(pg_temp.affected($q$update exercises set name = 'X'$q$), 0::bigint,
  'Trainer kann globale Übungen nicht ändern');

-- ================================================================ Trainer B
select pg_temp.login('b0000000-0000-0000-0000-00000000000c');
select is(pg_temp.affected($q$delete from trainings where team_id = 'aaaaaaaa-0000-0000-0000-000000000000'$q$), 0::bigint, 'Trainer B kann Trainings von Team A nicht löschen');
select is((select count(*) from players), 1::bigint, 'Trainer B sieht nur seine Spieler');

select pg_temp.logout();
select * from finish();
rollback;
