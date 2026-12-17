-- Tests für Phase 4 (pgTAP): Kontakte nur für Trainer, Kalender-Abo und geteilter Plan per geheimem Link.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(19);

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

insert into auth.users (id, email, aud, role) values
  ('f0000000-0000-0000-0000-000000000001', 'coach-a@test.local', 'authenticated', 'authenticated'),
  ('f0000000-0000-0000-0000-000000000002', 'coach-b@test.local', 'authenticated', 'authenticated'),
  ('f0000000-0000-0000-0000-000000000003', 'player-a@test.local', 'authenticated', 'authenticated');

select pg_temp.login('f0000000-0000-0000-0000-000000000001');
select create_team('Team A', null, 'Coach A');
select pg_temp.login('f0000000-0000-0000-0000-000000000002');
select create_team('Team B', null, 'Coach B');
select pg_temp.logout();
create temp table ids as select (select id from teams where name = 'Team A') as a, (select id from teams where name = 'Team B') as b,
  (select invite_code from teams where name = 'Team A') as code_a,
  (select calendar_token from teams where name = 'Team A') as cal_a;
grant select on ids to authenticated, anon;
select pg_temp.login('f0000000-0000-0000-0000-000000000003');
select join_team((select code_a from ids), 'Pia', 'Puck', 'skater');

-- ---------------------------------------------------------------- Kontakte
select pg_temp.login('f0000000-0000-0000-0000-000000000001');
insert into players (team_id, first_name, last_name, role) values ((select a from ids), 'Ohne', 'Konto', 'skater');
select lives_ok($$ insert into player_contacts (player_id, email)
  select id, 'ohne.konto@test.local' from players where first_name = 'Ohne' $$, 'Trainer speichert E-Mail eines Spielers');
select throws_ok($$ insert into player_contacts (player_id, email)
  select id, 'kein-mail' from players where first_name = 'Pia' $$, '23514', null, 'Ungültige E-Mail wird abgelehnt');
select pg_temp.login('f0000000-0000-0000-0000-000000000003');
select is((select count(*) from player_contacts), 0::bigint, 'Spieler sehen keine E-Mail-Adressen');
select pg_temp.logout();
create temp table pia as select id from players where first_name = 'Pia';
grant select on pia to authenticated;
select pg_temp.login('f0000000-0000-0000-0000-000000000002');
select is((select count(*) from player_contacts), 0::bigint, 'Fremder Trainer sieht keine E-Mail-Adressen');
select throws_ok($$ insert into player_contacts (player_id, email) values ((select id from pia), 'x@test.local') $$, '42501', null, 'Fremder Trainer kann keine Kontakte anlegen');

-- Beitritt übernimmt den importierten Spieler (über den Namen), statt ein Duplikat anzulegen
select pg_temp.logout();
insert into auth.users (id, email, aud, role) values
  ('f0000000-0000-0000-0000-000000000004', 'ohne.konto@test.local', 'authenticated', 'authenticated'),
  ('f0000000-0000-0000-0000-000000000005', 'neu@test.local', 'authenticated', 'authenticated');
select pg_temp.login('f0000000-0000-0000-0000-000000000004');
select join_team((select code_a from ids), 'Oliver', 'Anders', 'goalie');
select pg_temp.logout();
select is((select user_id from players where first_name = 'Oliver'), 'f0000000-0000-0000-0000-000000000004'::uuid,
  'Beitritt mit der importierten E-Mail übernimmt den Spieler');
select pg_temp.login('f0000000-0000-0000-0000-000000000001');
insert into players (team_id, first_name, last_name, role) values ((select a from ids), 'Nina', 'Neu', 'skater');
select pg_temp.login('f0000000-0000-0000-0000-000000000005');
select join_team((select code_a from ids), 'nina', 'NEU', 'skater');
select pg_temp.logout();
select is((select count(*) from players where lower(first_name) = 'nina'), 1::bigint, 'Beitritt mit gleichem Namen erzeugt kein Duplikat');

-- ---------------------------------------------------------------- Kalender
select pg_temp.login('f0000000-0000-0000-0000-000000000001');
insert into trainings (team_id, training_date, start_time, ice_time_minutes)
  values ((select a from ids), (now() at time zone 'Europe/Zurich')::date + 2, '19:00', 60);
select pg_temp.logout();
set local role anon;
select is((select count(*) from team_calendar((select cal_a from ids)) where training_id is not null), 1::bigint, 'Kalender liefert Trainings ohne Login');
select is((select count(*) from team_calendar('falsch-falsch-falsch-falsch')), 0::bigint, 'Falscher Link liefert nichts');
select is((select count(*) from team_calendar('')), 0::bigint, 'Leerer Link liefert nichts');
select throws_ok($$ select rotate_calendar_token((select a from ids)) $$, '42501', null, 'Anonym kann den Link nicht erneuern');
reset role;
select pg_temp.login('f0000000-0000-0000-0000-000000000002');
select throws_ok($$ select rotate_calendar_token((select a from ids)) $$, '42501', null, 'Fremder Trainer kann den Link nicht erneuern');
select pg_temp.login('f0000000-0000-0000-0000-000000000001');
select isnt(rotate_calendar_token((select a from ids)), (select cal_a from ids), 'Trainer erneuert den Link');
select pg_temp.logout();
set local role anon;
select is((select count(*) from team_calendar((select cal_a from ids))), 0::bigint, 'Alter Link funktioniert danach nicht mehr');
reset role;

-- ---------------------------------------------------------------- Geteilter Plan
select pg_temp.login('f0000000-0000-0000-0000-000000000001');
select throws_ok($$ select set_plan_share((select id from trainings where team_id = (select a from ids)), true) $$,
  '22023', null, 'Ohne gespeicherten Plan kein Link');
insert into training_plans (training_id, ice_time_minutes, focus, field_players, goalies)
  select id, 60, 'mixed', 10, 1 from trainings where team_id = (select a from ids);
insert into training_plan_items (plan_id, position, exercise_id, start_minute, duration_minutes)
  select p.id, 0, (select id from exercises where team_id is null limit 1), 0, 60 from training_plans p;
create temp table share as select set_plan_share((select id from trainings where team_id = (select a from ids)), true) as token;
grant select on share to anon, authenticated;
select pg_temp.login('f0000000-0000-0000-0000-000000000002');
select throws_ok($$ select set_plan_share((select id from trainings limit 1), false) $$, '42501', null, 'Fremder Trainer kann die Freigabe nicht ändern');
select pg_temp.logout();
set local role anon;
select is((shared_plan((select token from share)) ->> 'team_name'), 'Team A', 'Geteilter Plan ohne Login lesbar');
select is(json_array_length(shared_plan((select token from share)) -> 'items'), 1, 'mit seinen Übungen');
reset role;
select pg_temp.login('f0000000-0000-0000-0000-000000000001');
select set_plan_share((select id from trainings where team_id = (select a from ids)), false);
select pg_temp.logout();
set local role anon;
select ok(shared_plan((select token from share)) is null, 'Nach Aufheben der Freigabe nicht mehr lesbar');
reset role;

select * from finish();
rollback;
