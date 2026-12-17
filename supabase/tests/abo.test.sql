-- Tests für Phase 5 (pgTAP): Abo nur lesbar, Team erbt die Stufe des Besitzers.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(7);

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
  ('a1000000-0000-0000-0000-000000000001', 'owner@test.local', 'authenticated', 'authenticated'),
  ('a1000000-0000-0000-0000-000000000002', 'player@test.local', 'authenticated', 'authenticated'),
  ('a1000000-0000-0000-0000-000000000003', 'fremd@test.local', 'authenticated', 'authenticated');
select pg_temp.login('a1000000-0000-0000-0000-000000000001');
select create_team('Pro Team', null, 'Owner');
select pg_temp.logout();
create temp table ids as select id as team, invite_code as code from teams where name = 'Pro Team';
grant select on ids to authenticated;
select pg_temp.login('a1000000-0000-0000-0000-000000000002');
select join_team((select code from ids), 'Pia', 'Pro', 'skater');

select pg_temp.login('a1000000-0000-0000-0000-000000000001');
select ok(team_subscription((select team from ids)) is null, 'Ohne Abo-Eintrag: null (Standardstufe)');
select throws_ok($$ insert into subscriptions (user_id, plan) values (auth.uid(), 'pro') $$, '42501', null,
  'Niemand kann sich selbst Pro geben');

select pg_temp.logout();
insert into subscriptions (user_id, plan, status) values ('a1000000-0000-0000-0000-000000000001', 'pro', 'active');

select pg_temp.login('a1000000-0000-0000-0000-000000000001');
select is(team_subscription((select team from ids)) ->> 'plan', 'pro', 'Besitzer sieht Pro');
select is((select count(*) from subscriptions), 1::bigint, 'Besitzer liest sein Abo');
select pg_temp.login('a1000000-0000-0000-0000-000000000002');
select is(team_subscription((select team from ids)) ->> 'plan', 'pro', 'Spieler erben die Stufe des Teams');
select is((select count(*) from subscriptions), 0::bigint, 'Spieler sehen das Abo des Trainers nicht direkt');
select pg_temp.login('a1000000-0000-0000-0000-000000000003');
select ok(team_subscription((select team from ids)) is null, 'Fremde erfahren nichts über das Abo');

select * from finish();
rollback;
