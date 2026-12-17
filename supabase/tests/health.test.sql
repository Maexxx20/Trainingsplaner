-- Tests für die Prüffunktion der Statusseite (pgTAP).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(4);

set local role anon;
select lives_ok($$ select app_health() $$, 'anon darf app_health() aufrufen');
select is((app_health() ->> 'schema'), '20261224', 'Schema-Version stimmt');
select ok((app_health() ->> 'global_exercises')::int >= 0, 'liefert Anzahl Übungen');
select is((select count(*) from json_object_keys(app_health())), 3::bigint, 'liefert nur Zahlen, keine Daten');
reset role;

select * from finish();
rollback;
