-- FlowState: daily habits (Namaz, No smoking, Exercise …) and their day-by-day check-ins.
-- Run once in the Supabase SQL editor, after 006_job_serial.sql.
-- Only adds new tables: nothing existing is changed.

create table public.habits (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  -- prayer: the five daily prayers · do: something to do (optionally a number, e.g. 30 min)
  -- avoid: something to stay away from (e.g. smoking)
  kind        text not null check (kind in ('prayer', 'do', 'avoid')),
  target      integer not null default 1 check (target between 1 and 10000),
  unit        text check (unit is null or char_length(unit) <= 20),
  -- Days it's scheduled: bit 0 = Sunday … bit 6 = Saturday; 127 = every day.
  days        smallint not null default 127 check (days between 1 and 127),
  color       text,
  sort_order  integer not null default 0,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (id, user_id)
);

create table public.habit_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  habit_id    uuid not null,
  day         date not null,
  -- kept: done / clean day · partial: some of it (e.g. 3 of 5 prayers) · missed · rest: a planned day off
  status      text not null check (status in ('kept', 'partial', 'missed', 'rest')),
  value       integer not null default 0 check (value between 0 and 10000),
  -- Prayer detail, e.g. {"fajr":"on_time","dhuhr":"late","asr":"missed"}
  detail      jsonb not null default '{}'::jsonb,
  note        text check (note is null or char_length(note) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (habit_id, day),
  -- the habit must belong to the same user; logs go with their habit
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);

create index habits_user_idx      on public.habits (user_id, sort_order);
create index habit_logs_user_day  on public.habit_logs (user_id, day);

create trigger habit_logs_touch_updated_at
  before update on public.habit_logs
  for each row execute function public.touch_updated_at();

alter table public.habits     enable row level security;
alter table public.habit_logs enable row level security;

create policy "own habits" on public.habits for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own habit logs" on public.habit_logs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
