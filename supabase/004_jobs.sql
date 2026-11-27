-- FlowState: job applications (the Jobs menu).
-- Run once in the Supabase SQL editor, after 003_editable_actual_time.sql.

create table public.job_applications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  title         text not null check (char_length(title) between 1 and 160),
  organization  text not null check (char_length(organization) between 1 and 160),
  post_name     text not null check (char_length(post_name) between 1 and 160),
  grade         smallint check (grade between 9 and 20),
  apply_date    date not null,
  status        text not null default 'preli'
                check (status in ('preli', 'written', 'viva', 'practical', 'not_appeared')),
  result        text check (result in ('pass', 'fail')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index job_applications_user_date_idx on public.job_applications (user_id, apply_date desc);

create trigger job_applications_touch_updated_at
  before update on public.job_applications
  for each row execute function public.touch_updated_at();

alter table public.job_applications enable row level security;

create policy "own job applications" on public.job_applications for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
