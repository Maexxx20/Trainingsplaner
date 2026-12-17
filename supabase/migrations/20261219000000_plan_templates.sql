-- Extra 2: Trainingspläne als Vorlage speichern und wiederverwenden.
-- Eine Vorlage gehört zu einem Team und ist nur für dessen Trainer sichtbar.
-- Die Übungen stehen als JSON-Liste [{exerciseId, durationMinutes}] in der Vorlage. Bewusst ohne
-- Fremdschlüssel: Wird eine eigene Übung später gelöscht, bleibt die Vorlage nutzbar (die Übung fehlt dann).

create table plan_templates (
  id                uuid primary key default gen_random_uuid(),
  team_id           uuid not null references teams (id) on delete cascade,
  name              text not null check (char_length(trim(name)) between 1 and 60),
  focus             training_focus not null,
  ice_time_minutes  smallint not null check (ice_time_minutes between 15 and 180),
  items             jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30),
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now()
);

create index plan_templates_team_idx on plan_templates (team_id, created_at desc);

alter table plan_templates enable row level security;

create policy "Trainer sehen Vorlagen" on plan_templates
  for select to authenticated using (is_team_coach(team_id));
create policy "Trainer erstellen Vorlagen" on plan_templates
  for insert to authenticated with check (is_team_coach(team_id));
create policy "Trainer ändern Vorlagen" on plan_templates
  for update to authenticated using (is_team_coach(team_id)) with check (is_team_coach(team_id));
create policy "Trainer löschen Vorlagen" on plan_templates
  for delete to authenticated using (is_team_coach(team_id));
