-- Teil 3 / Phase 5: Abo-Modell vorbereiten (ohne Zahlungen)
-- Ein Abo gehört einem Konto (dem Trainer, der zahlt). Ein Team erbt die Stufe seines Besitzers
-- (teams.coach_id), damit Assistenztrainer und Spieler automatisch mitprofitieren.
-- Geschrieben wird die Tabelle später nur vom Stripe-Webhook mit dem Service-Schlüssel;
-- normale Konten dürfen ihr Abo nur lesen.

create table subscriptions (
  user_id                 uuid primary key references auth.users (id) on delete cascade,
  plan                    text not null default 'free' check (plan in ('free', 'pro')),
  status                  text not null default 'active'
                          check (status in ('active', 'trialing', 'past_due', 'canceled', 'incomplete')),
  current_period_end      timestamptz,
  cancel_at_period_end    boolean not null default false,
  -- Für Stripe vorbereitet (siehe NEXT_STEPS.md), heute leer
  provider                text check (provider in ('stripe', 'manual')),
  provider_customer_id    text unique,
  provider_subscription_id text unique,
  updated_at              timestamptz not null default now()
);
alter table subscriptions enable row level security;
create policy "Eigenes Abo lesen" on subscriptions
  for select to authenticated using (user_id = auth.uid());
-- Keine insert/update/delete-Policies: nur service_role (Webhook) oder SQL Editor.

-- Abo-Stand eines Teams für Mitglieder. null = kein Abo-Eintrag (App nimmt dann die Standardstufe).
create or replace function team_subscription(p_team uuid)
returns json language sql stable security definer set search_path = public as $$
  select case when is_team_member(p_team) then (
    select json_build_object(
      'plan', s.plan, 'status', s.status, 'current_period_end', s.current_period_end,
      'cancel_at_period_end', s.cancel_at_period_end)
    from teams t join subscriptions s on s.user_id = t.coach_id
    where t.id = p_team
  ) end;
$$;
revoke execute on function team_subscription(uuid) from public, anon;
grant execute on function team_subscription(uuid) to authenticated;

-- Statusseite
create or replace function app_health()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'schema', '20261222',
    'global_exercises', (select count(*) from exercises where team_id is null),
    'templates_table', to_regclass('public.plan_templates') is not null
  );
$$;
