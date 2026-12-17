-- Tests für Extra 1 (pgTAP): Erinnerungs-Empfänger und Abmeldung von Erinnerungen.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(10);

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
  ('c1000000-0000-0000-0000-000000000001', 'coach@rem.local', 'authenticated', 'authenticated'),
  ('c1000000-0000-0000-0000-000000000002', 'Anna@Rem.local', 'authenticated', 'authenticated'),
  ('c1000000-0000-0000-0000-000000000003', 'ben@rem.local', 'authenticated', 'authenticated'),
  ('c1000000-0000-0000-0000-000000000004', 'cleo@rem.local', 'authenticated', 'authenticated');

select pg_temp.login('c1000000-0000-0000-0000-000000000001');
select create_team('Team Erinnerung', null, 'Coach');
select pg_temp.logout();

create temp table ids as select id as team, invite_code as code from teams where name = 'Team Erinnerung';
grant select on ids to authenticated;

select pg_temp.login('c1000000-0000-0000-0000-000000000002');
select join_team((select code from ids), 'Anna', 'A', 'skater');
select pg_temp.login('c1000000-0000-0000-0000-000000000003');
select join_team((select code from ids), 'Ben', 'B', 'skater');
select pg_temp.login('c1000000-0000-0000-0000-000000000004');
select join_team((select code from ids), 'Cleo', 'C', 'goalie');
select pg_temp.logout();

-- Training morgen, Ben hat schon geantwortet, ein importierter Spieler mit Kontakt, einer ohne E-Mail
insert into trainings (id, team_id, training_date, start_time, ice_time_minutes)
  select 'c2000000-0000-0000-0000-000000000001', team, date '2030-01-15', '19:00', 60 from ids;
insert into trainings (id, team_id, training_date, start_time, ice_time_minutes)
  select 'c2000000-0000-0000-0000-000000000002', team, date '2030-01-16', '19:00', 60 from ids;
insert into attendance (training_id, player_id, status)
  select 'c2000000-0000-0000-0000-000000000001', id, 'yes' from players where first_name = 'Ben';
insert into players (team_id, first_name, last_name) select team, 'Dario', 'D' from ids;
insert into players (team_id, first_name, last_name) select team, 'Eva', 'E' from ids;
insert into player_contacts (player_id, email) select id, 'dario@rem.local' from players where first_name = 'Dario';

select is(
  (select array_agg(first_name order by first_name) from reminder_jobs('2030-01-15')),
  array['Anna', 'Cleo', 'Dario'],
  'Nur Spieler mit E-Mail und ohne Antwort werden erinnert'
);
select is((select email from reminder_jobs('2030-01-15') where first_name = 'Anna'), 'anna@rem.local', 'E-Mail aus dem Konto, kleingeschrieben');
select is((select email from reminder_jobs('2030-01-15') where first_name = 'Dario'), 'dario@rem.local', 'E-Mail aus dem CSV-Kontakt');
select is((select count(*)::int from reminder_jobs('2030-01-14')), 0, 'Kein Training, keine Erinnerung');

-- Cleo schaltet Erinnerungen aus
select pg_temp.login('c1000000-0000-0000-0000-000000000004');
select is(my_reminder_setting(), true, 'Standard: Erinnerungen an');
select set_my_reminders(false);
select is(my_reminder_setting(), false, 'Spielerin kann Erinnerungen ausschalten');
select pg_temp.login('c1000000-0000-0000-0000-000000000001');
select is(my_reminder_setting(), null, 'Trainer ohne Spielereintrag: keine Einstellung');
select throws_ok($$ select * from reminder_jobs('2030-01-15') $$, '42501', null, 'Angemeldete Konten dürfen die Empfängerliste nicht lesen');
select pg_temp.logout();
set local role anon;
select throws_ok($$ select * from reminder_jobs('2030-01-15') $$, '42501', null, 'Anonyme dürfen die Empfängerliste nicht lesen');
reset role;

select is(
  (select array_agg(first_name order by first_name) from reminder_jobs('2030-01-15')),
  array['Anna', 'Dario'],
  'Ausgeschaltete Erinnerungen werden respektiert'
);

select * from finish();
rollback;
