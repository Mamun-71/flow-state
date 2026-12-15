-- DaybookLife: a daily study goal (Statistics marks the days you reached it).
-- Run once in the Supabase SQL editor, after 011_job_post_no_emotions.sql. Safe to run twice.
-- Only adds one column to profiles; nothing existing changes.

begin;

alter table public.profiles
  add column if not exists study_goal_minutes integer
  check (study_goal_minutes is null or study_goal_minutes between 15 and 1440);

-- Each user may set their own goal (the "update own profile" policy limits it to their row).
grant update (study_goal_minutes) on public.profiles to authenticated;

commit;
