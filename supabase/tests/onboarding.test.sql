-- Onboarding-Tests (pgTAP): Team erstellen, Beitritt per Code, zweiter Trainer, Spieler entfernen.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(22);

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

insert into auth.users (id, email, aud, role) values
  ('c0000000-0000-0000-0000-000000000001', 'coach@test.local', 'authenticated', 'authenticated'),
  ('c0000000-0000-0000-0000-000000000002', 'coach2@test.local', 'authenticated', 'authenticated'),
  ('c0000000-0000-0000-0000-000000000003', 'player@test.local', 'authenticated', 'authenticated'),
  ('c0000000-0000-0000-0000-000000000004', 'fremd@test.local', 'authenticated', 'authenticated');

-- ---------------------------------------------------------------- Trainer erstellt Team
select pg_temp.login('c0000000-0000-0000-0000-000000000001');
select lives_ok($$ select create_team('Testteam', 'EHC Test', 'Chris Coach') $$, 'Trainer erstellt ein Team');
select is((select count(*) from teams where name = 'Testteam'), 1::bigint, 'Trainer sieht sein neues Team');
select is((select display_name from team_coaches where user_id = 'c0000000-0000-0000-0000-000000000001'),
  'Chris Coach', 'Trainer ist automatisch als Trainer eingetragen');
select ok((select length(invite_code) = 6 from teams where name = 'Testteam'), 'Team hat einen 6-stelligen Spielercode');
select ok((select length(coach_invite_code) = 12 from team_secrets), 'Trainer sieht den Trainer-Code');
select throws_ok($$ select create_team('  ', null, null) $$, '22023', null, 'Leerer Teamname wird abgelehnt');

-- Codes für die weiteren Schritte merken (als Superuser lesbar)
select pg_temp.logout();
create temp table codes as
  select t.invite_code, s.coach_invite_code, t.id as team_id
  from teams t join team_secrets s on s.team_id = t.id where t.name = 'Testteam';
grant select on codes to authenticated, anon;

-- ---------------------------------------------------------------- Anonym
set local role anon;
select is((select count(*) from team_preview((select invite_code from codes))), 1::bigint,
  'Teamvorschau per Code funktioniert auch ohne Login');
select is((select count(*) from team_preview('FALSCH')), 0::bigint, 'Unbekannter Code liefert nichts');
select throws_ok($$ select join_team((select invite_code from codes), 'A', 'B', 'skater') $$,
  '42501', null, 'Anonym kann nicht beitreten');
reset role;

-- ---------------------------------------------------------------- Spieler tritt bei
select pg_temp.login('c0000000-0000-0000-0000-000000000003');
select is((select count(*) from team_secrets), 0::bigint, 'Spieler sieht keinen Trainer-Code');
select lives_ok($$ select join_team(lower((select invite_code from codes)), 'Pia', 'Puck', 'goalie') $$,
  'Spieler tritt mit Code bei (Gross/Klein egal)');
select is((select role::text from players where user_id = 'c0000000-0000-0000-0000-000000000003'), 'goalie',
  'Spieler ist mit Rolle im Kader');
select is((select count(*) from teams), 1::bigint, 'Spieler sieht danach sein Team');
select lives_ok($$ select join_team((select invite_code from codes), 'Pia', 'Puck', 'goalie') $$,
  'Erneuter Beitritt erzeugt kein Duplikat');
select is((select count(*) from players where user_id = 'c0000000-0000-0000-0000-000000000003'), 1::bigint,
  'Nur ein Spielereintrag');
select ok(join_team_as_coach((select invite_code from codes), 'Pia') is null,
  'Spielercode taugt nicht als Trainer-Code (kein Team, seit Phase 6 null statt Fehler)');

-- ---------------------------------------------------------------- Zweiter Trainer
select pg_temp.login('c0000000-0000-0000-0000-000000000002');
select lives_ok($$ select join_team_as_coach((select coach_invite_code from codes), 'Co Trainer') $$,
  'Zweiter Trainer tritt mit Trainer-Code bei');
select lives_ok($$ insert into trainings (team_id, training_date, start_time, ice_time_minutes)
  values ((select team_id from codes), current_date + 7, '18:15', 60) $$, 'Zweiter Trainer legt Trainings an');
select is(pg_temp.affected($$ delete from team_coaches where user_id = 'c0000000-0000-0000-0000-000000000001' $$),
  0::bigint, 'Zweiter Trainer kann den Haupttrainer nicht entfernen');

-- ---------------------------------------------------------------- Haupttrainer verwaltet
select pg_temp.login('c0000000-0000-0000-0000-000000000001');
select is(pg_temp.affected($$ update players set active = false where user_id = 'c0000000-0000-0000-0000-000000000003' $$),
  1::bigint, 'Trainer entfernt Spieler (inaktiv)');

-- Entfernter Spieler sieht nichts mehr
select pg_temp.login('c0000000-0000-0000-0000-000000000003');
select is((select count(*) from teams), 0::bigint, 'Entfernter Spieler sieht das Team nicht mehr');

-- Fremder sieht nichts
select pg_temp.login('c0000000-0000-0000-0000-000000000004');
select is((select count(*) from team_coaches), 0::bigint, 'Fremder sieht keine Trainer');

select pg_temp.logout();
select * from finish();
rollback;
