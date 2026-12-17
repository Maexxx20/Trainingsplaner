-- Tests für die Extras (pgTAP): Vorlagen und eigene Übungen sind nur fürs eigene Team.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(9);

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
  ('e0000000-0000-0000-0000-000000000001', 'coach-a@test.local', 'authenticated', 'authenticated'),
  ('e0000000-0000-0000-0000-000000000002', 'coach-b@test.local', 'authenticated', 'authenticated'),
  ('e0000000-0000-0000-0000-000000000003', 'player-a@test.local', 'authenticated', 'authenticated');

-- Zwei Teams, Spieler tritt Team A bei
select pg_temp.login('e0000000-0000-0000-0000-000000000001');
select create_team('Team A', null, 'Coach A');
select pg_temp.login('e0000000-0000-0000-0000-000000000002');
select create_team('Team B', null, 'Coach B');
select pg_temp.logout();
create temp table ids as select (select id from teams where name = 'Team A') as a, (select id from teams where name = 'Team B') as b,
  (select invite_code from teams where name = 'Team A') as code_a;
grant select on ids to authenticated;
select pg_temp.login('e0000000-0000-0000-0000-000000000003');
select join_team((select code_a from ids), 'Pia', 'Puck', 'skater');

-- ---------------------------------------------------------------- Vorlagen
select pg_temp.login('e0000000-0000-0000-0000-000000000001');
select lives_ok($$ insert into plan_templates (team_id, name, focus, ice_time_minutes, items)
  values ((select a from ids), 'Dienstag', 'passing', 60, '[{"exerciseId":"x","durationMinutes":60}]') $$,
  'Trainer A speichert eine Vorlage');
select throws_ok($$ insert into plan_templates (team_id, name, focus, ice_time_minutes, items)
  values ((select b from ids), 'Fremd', 'passing', 60, '[{"exerciseId":"x","durationMinutes":60}]') $$,
  '42501', null, 'Trainer A kann keine Vorlage für Team B anlegen');
select throws_ok($$ insert into plan_templates (team_id, name, focus, ice_time_minutes, items)
  values ((select a from ids), 'Leer', 'passing', 60, '[]') $$,
  '23514', null, 'Vorlage ohne Übungen wird abgelehnt');

select pg_temp.login('e0000000-0000-0000-0000-000000000002');
select is((select count(*) from plan_templates), 0::bigint, 'Trainer B sieht die Vorlage von Team A nicht');
select is(pg_temp.affected($$ delete from plan_templates $$), 0::bigint, 'Trainer B kann sie nicht löschen');

select pg_temp.login('e0000000-0000-0000-0000-000000000003');
select is((select count(*) from plan_templates), 0::bigint, 'Spieler sehen keine Vorlagen');
select throws_ok($$ insert into plan_templates (team_id, name, focus, ice_time_minutes, items)
  values ((select a from ids), 'Spieler', 'passing', 60, '[{"exerciseId":"x","durationMinutes":60}]') $$,
  '42501', null, 'Spieler können keine Vorlagen anlegen');

select pg_temp.login('e0000000-0000-0000-0000-000000000001');
select is((select count(*) from plan_templates), 1::bigint, 'Trainer A sieht seine Vorlage');
select is(pg_temp.affected($$ delete from plan_templates where name = 'Dienstag' $$), 1::bigint, 'Trainer A löscht seine Vorlage');

select * from finish();
rollback;
