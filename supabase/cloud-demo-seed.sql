-- =====================================================================
-- Demo-Team für die Cloud (Supabase SQL Editor)
-- =====================================================================
-- Legt ein Beispielteam mit 18 Spielern, vergangenen und kommenden
-- Trainings und Anmeldungen an. Du bist darin Trainer.
--
-- So gehts:
--   1. In der App einmal mit deiner E-Mail anmelden (Magic Link), damit
--      dein Konto existiert. KEIN Team anlegen.
--   2. Unten bei v_email deine E-Mail-Adresse eintragen.
--   3. Das ganze Skript im Supabase SQL Editor ausführen («Run»).
--
-- Mehrfach ausführbar: Ein bestehendes Team mit demselben Namen dieses
-- Trainers wird vorher gelöscht (inkl. Trainings und Anmeldungen).
-- Spieler haben kein eigenes Konto. Echte Spieler treten später per
-- Teamcode bei.
-- =====================================================================

do $$
declare
  v_email     text := 'DEINE-EMAIL@beispiel.ch';   -- ← HIER ANPASSEN
  v_team_name text := 'Demo-Team';
  v_club      text := 'EHC Beispiel';
  v_coach     uuid;
  v_team      uuid;
  v_today     date := (now() at time zone 'Europe/Zurich')::date;
  v_day       date;
  v_training  uuid;
  v_player    record;
  v_week      int;
  v_rate      numeric;
  v_focus     training_focus[] := array['passing','buildup','shooting','skating','special_teams','mixed']::training_focus[];
  v_i         int := 0;
begin
  if v_email = 'DEINE-EMAIL@beispiel.ch' then
    raise exception 'Bitte zuerst v_email oben im Skript durch deine E-Mail-Adresse ersetzen.';
  end if;

  select id into v_coach from auth.users where lower(email) = lower(trim(v_email));
  if v_coach is null then
    raise exception 'Kein Konto mit der E-Mail % gefunden. Bitte zuerst in der App einmal anmelden.', v_email;
  end if;

  delete from teams where coach_id = v_coach and name = v_team_name;

  insert into teams (name, club_name, coach_id)
  values (v_team_name, v_club, v_coach)
  returning id into v_team;           -- Trigger legt Trainer-Eintrag und Codes an

  insert into players (team_id, first_name, last_name, role, jersey_number)
  values
    (v_team, 'Luca',    'Brunner',  'goalie', 1),
    (v_team, 'Noah',    'Gerber',   'goalie', 30),
    (v_team, 'Jonas',   'Meier',    'skater', 4),
    (v_team, 'Elias',   'Keller',   'skater', 5),
    (v_team, 'Levin',   'Frei',     'skater', 7),
    (v_team, 'Nico',    'Baumann',  'skater', 8),
    (v_team, 'Samuel',  'Huber',    'skater', 10),
    (v_team, 'Tim',     'Schmid',   'skater', 11),
    (v_team, 'Robin',   'Weber',    'skater', 12),
    (v_team, 'Fabian',  'Steiner',  'skater', 14),
    (v_team, 'Dario',   'Moser',    'skater', 16),
    (v_team, 'Marco',   'Fischer',  'skater', 17),
    (v_team, 'Yanick',  'Zürcher',  'skater', 19),
    (v_team, 'Silvan',  'Graf',     'skater', 21),
    (v_team, 'Cédric',  'Rochat',   'skater', 22),
    (v_team, 'Lars',    'Wyss',     'skater', 24),
    (v_team, 'Pascal',  'Roth',     'skater', 27),
    (v_team, 'Andrin',  'Bühler',   'skater', 88);

  -- Trainings: dienstags und donnerstags, 8 Wochen zurück bis 2 Wochen voraus
  for v_week in -8..1 loop
    foreach v_day in array array[
      v_today - extract(isodow from v_today)::int + 2 + v_week * 7,   -- Dienstag
      v_today - extract(isodow from v_today)::int + 4 + v_week * 7    -- Donnerstag
    ] loop
      v_i := v_i + 1;
      insert into trainings (team_id, training_date, start_time, ice_time_minutes, focus, location)
      values (v_team, v_day, time '19:45', case when v_i % 3 = 0 then 75 else 60 end,
              v_focus[1 + v_i % array_length(v_focus, 1)], 'Eishalle Beispiel')
      returning id into v_training;

      -- Anmeldungen: vergangene Trainings vollständig, nächstes Training zur Hälfte
      if v_day < v_today or v_day < v_today + 3 then
        for v_player in select id, jersey_number from players where team_id = v_team loop
          v_rate := 0.55 + (v_player.jersey_number % 5) * 0.09;      -- pro Spieler eigene Präsenzquote
          if v_day >= v_today and random() < 0.4 then continue; end if; -- noch nicht gemeldet
          insert into attendance (training_id, player_id, status)
          values (v_training, v_player.id, case when random() < v_rate then 'yes' else 'no' end::attendance_status);
        end loop;
      end if;
    end loop;
  end loop;

  raise notice 'Demo-Team angelegt (Team-ID %). Teamcode: %', v_team, (select invite_code from teams where id = v_team);
end $$;
