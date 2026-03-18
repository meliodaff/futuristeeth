-- Oral chart audit trail table.
-- Run this in Supabase SQL Editor.

create table if not exists public.oral_chart_history (
  history_id uuid primary key default gen_random_uuid(),
  chart_id uuid not null references public.oral_charts(chart_id) on delete cascade,
  patient_id uuid references public.patients(patient_id) on delete set null,
  entity_type text not null check (entity_type in ('chart', 'tooth')),
  change_type text not null check (change_type in ('update', 'upsert')),
  tooth_code integer,
  previous_data jsonb not null default '{}'::jsonb,
  next_data jsonb not null default '{}'::jsonb,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now()
);

create index if not exists idx_oral_chart_history_chart_changed_at
  on public.oral_chart_history (chart_id, changed_at desc);

create index if not exists idx_oral_chart_history_patient_changed_at
  on public.oral_chart_history (patient_id, changed_at desc);

create index if not exists idx_oral_chart_history_tooth
  on public.oral_chart_history (chart_id, tooth_code, changed_at desc);

alter table public.oral_chart_history enable row level security;

-- Allow authenticated users to read and write history rows.
drop policy if exists oral_chart_history_select_authenticated on public.oral_chart_history;
create policy oral_chart_history_select_authenticated
  on public.oral_chart_history
  for select
  to authenticated
  using (true);

drop policy if exists oral_chart_history_insert_authenticated on public.oral_chart_history;
create policy oral_chart_history_insert_authenticated
  on public.oral_chart_history
  for insert
  to authenticated
  with check (true);
