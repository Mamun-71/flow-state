-- DaybookLife: link a job's exam to a study category, to see study time against days left.
-- Run once in the Supabase SQL editor, after 012_study_goal.sql. Safe to run twice.
-- Only adds one column to job_applications; nothing existing changes.

begin;

alter table public.job_applications
  add column if not exists prep_category_id uuid references public.categories (id) on delete set null;

create index if not exists job_applications_prep_category_idx on public.job_applications (prep_category_id);

commit;
