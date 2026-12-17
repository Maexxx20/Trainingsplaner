-- Teil 3 / Phase 1: Prüffunktion für die Deployment-Prüfseite (/status).
-- Darf ohne Login aufgerufen werden und verrät nur Zahlen, keine Daten.

create or replace function app_health()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'schema', '20261220',
    'global_exercises', (select count(*) from exercises where team_id is null),
    'templates_table', to_regclass('public.plan_templates') is not null
  );
$$;
revoke execute on function app_health() from public;
grant execute on function app_health() to anon, authenticated;
