-- Extra 1: E-Mail-Erinnerung "Training morgen, bitte an- oder abmelden" (vorbereitet, ohne Versand)

-- Spieler können Erinnerungen ausschalten
alter table players add column if not exists reminders_enabled boolean not null default true;

-- Eigene Einstellung lesen (null = kein Spielereintrag)
create or replace function my_reminder_setting()
returns boolean language sql stable security definer set search_path = public as $$
  select bool_and(reminders_enabled) from players where user_id = auth.uid();
$$;

-- Eigene Einstellung ändern (gilt für alle eigenen Spielereinträge)
create or replace function set_my_reminders(p_enabled boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Bitte zuerst anmelden.' using errcode = '42501';
  end if;
  update players set reminders_enabled = coalesce(p_enabled, true) where user_id = auth.uid();
end;
$$;

revoke all on function my_reminder_setting() from public, anon;
revoke all on function set_my_reminders(boolean) from public, anon;
grant execute on function my_reminder_setting() to authenticated;
grant execute on function set_my_reminders(boolean) to authenticated;

-- Wer muss für die Trainings an p_day erinnert werden?
-- Aktive Spieler mit E-Mail (Konto oder CSV-Kontakt), Erinnerungen an, noch ohne An-/Abmeldung.
-- Nur für den Server-Job mit Service-Schlüssel, nie für Browser-Clients.
create or replace function reminder_jobs(p_day date)
returns table (
  training_id uuid, team_name text, training_date date, start_time time, location text,
  focus training_focus, player_id uuid, first_name text, email text
) language sql stable security definer set search_path = public as $$
  select t.id, tm.name, t.training_date, t.start_time, t.location, t.focus, p.id, p.first_name,
         lower(coalesce(u.email, c.email)) as email
    from trainings t
    join teams tm on tm.id = t.team_id
    join players p on p.team_id = t.team_id and p.active and p.reminders_enabled
    left join auth.users u on u.id = p.user_id
    left join player_contacts c on c.player_id = p.id
   where t.training_date = p_day
     and coalesce(u.email, c.email) is not null
     and not exists (select 1 from attendance a where a.training_id = t.id and a.player_id = p.id)
   order by t.start_time, tm.name, p.first_name;
$$;

revoke all on function reminder_jobs(date) from public, anon, authenticated;
grant execute on function reminder_jobs(date) to service_role;

-- Datenexport um die Einstellung ergänzen ist nicht nötig: sie steht im Spielereintrag (players.*)

create or replace function app_health()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'schema', '20261224',
    'global_exercises', (select count(*) from exercises where team_id is null),
    'templates_table', to_regclass('public.plan_templates') is not null
  );
$$;
