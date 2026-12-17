-- Tests für Phase 6 (pgTAP): Datenexport, Konto löschen, Rate-Limit, Längen.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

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
  ('b1000000-0000-0000-0000-000000000001', 'owner@test.local', 'authenticated', 'authenticated'),
  ('b1000000-0000-0000-0000-000000000002', 'assist@test.local', 'authenticated', 'authenticated'),
  ('b1000000-0000-0000-0000-000000000003', 'player@test.local', 'authenticated', 'authenticated'),
  ('b1000000-0000-0000-0000-000000000004', 'solo@test.local', 'authenticated', 'authenticated'),
  ('b1000000-0000-0000-0000-000000000005', 'brute@test.local', 'authenticated', 'authenticated');

select pg_temp.login('b1000000-0000-0000-0000-000000000001');
select create_team('Team Übergabe', null, 'Owner');
select pg_temp.login('b1000000-0000-0000-0000-000000000004');
select create_team('Team Solo', null, 'Solo');
select pg_temp.logout();
create temp table ids as select
  (select id from teams where name = 'Team Übergabe') as t1,
  (select id from teams where name = 'Team Solo') as t2,
  (select invite_code from teams where name = 'Team Übergabe') as code1,
  (select coach_invite_code from team_secrets s join teams t on t.id = s.team_id where t.name = 'Team Übergabe') as coach1;
grant select on ids to authenticated, anon;

select pg_temp.login('b1000000-0000-0000-0000-000000000002');
select join_team_as_coach((select coach1 from ids), 'Assistenz');
select pg_temp.login('b1000000-0000-0000-0000-000000000003');
select join_team((select code1 from ids), 'Pia', 'Player', 'skater');
select pg_temp.logout();
insert into trainings (team_id, training_date, start_time, ice_time_minutes) values ((select t1 from ids), current_date + 1, '19:00', 60);
insert into attendance (training_id, player_id, status)
  select tr.id, p.id, 'yes' from trainings tr, players p where tr.team_id = (select t1 from ids) and p.first_name = 'Pia';

-- ---------------------------------------------------------------- Export
select pg_temp.login('b1000000-0000-0000-0000-000000000003');
select is(export_my_data() -> 'account' ->> 'email', 'player@test.local', 'Export enthält das Konto');
select is(json_array_length(export_my_data() -> 'as_player'), 1, 'Export enthält den Spielereintrag');
select is(json_array_length(export_my_data() -> 'as_player' -> 0 -> 'attendance'), 1, 'mit Anmeldungen');
select is(json_array_length(export_my_data() -> 'as_coach'), 0, 'Spieler hat keine Trainerdaten');
select pg_temp.login('b1000000-0000-0000-0000-000000000001');
select is(json_array_length(export_my_data() -> 'as_coach' -> 0 -> 'players'), 1, 'Trainer-Export enthält den Kader');
select is(json_array_length(export_my_data() -> 'as_coach' -> 0 -> 'trainings'), 1, 'und die Trainings');
select pg_temp.logout();
set local role anon;
select throws_ok($$ select export_my_data() $$, '42501', null, 'Anonym kein Export');
reset role;

-- ---------------------------------------------------------------- Konto löschen
select pg_temp.login('b1000000-0000-0000-0000-000000000003');
select is((delete_my_account() ->> 'deleted_player_entries')::int, 1, 'Spieler löscht sein Konto');
select pg_temp.logout();
select is((select count(*) from players where first_name = 'Pia'), 0::bigint, 'Spielereintrag ist weg');
select is((select count(*) from auth.users where id = 'b1000000-0000-0000-0000-000000000003'), 0::bigint, 'Konto ist weg');

select pg_temp.login('b1000000-0000-0000-0000-000000000001');
select is((delete_my_account() ->> 'transferred_teams')::int, 1, 'Besitzer mit Assistenz: Team wird übergeben');
select pg_temp.logout();
select is((select coach_id from teams where id = (select t1 from ids)), 'b1000000-0000-0000-0000-000000000002'::uuid, 'Assistenz ist neuer Besitzer');

select pg_temp.login('b1000000-0000-0000-0000-000000000004');
select is((delete_my_account() ->> 'deleted_teams')::int, 1, 'Einziger Trainer: Team wird gelöscht');
select pg_temp.logout();
select is((select count(*) from teams where id = (select t2 from ids)), 0::bigint, 'Team Solo ist weg');

-- ---------------------------------------------------------------- Rate-Limit und Längen
select pg_temp.login('b1000000-0000-0000-0000-000000000005');
select throws_ok($$ do $b$ begin for i in 1..25 loop
    perform join_team('FALSCH', 'B', 'R', 'skater');
  end loop; end $b$ $$, 'P0429', null, 'Zu viele Beitrittsversuche werden blockiert');
select pg_temp.logout();
select pg_temp.login('b1000000-0000-0000-0000-000000000004');
select ok(join_team('FALSCH', 'B', 'R', 'skater') is null, 'Unbekannter Code liefert null (Fehlversuch zählt)');
select pg_temp.logout();
select throws_ok($$ insert into players (team_id, first_name, last_name) values ((select t1 from ids), repeat('x', 61), '') $$,
  '23514', null, 'Zu lange Namen lehnt die Datenbank ab');

select * from finish();
rollback;
