-- DaybookLife: Post No. on job applications, and more emotions for notes.
-- Run once in the Supabase SQL editor, after 010_habit_kinds_emotions.sql. Safe to run twice.

begin;

-- The post number from the circular, e.g. "12" or "12/2026". Optional.
alter table public.job_applications add column if not exists post_no text;
alter table public.job_applications drop constraint if exists job_applications_post_no_check;
alter table public.job_applications add constraint job_applications_post_no_check check (post_no is null or char_length(post_no) <= 40);

-- Emotions: the app keeps the list, so new ones can be added without another step.
alter table public.notes drop constraint if exists notes_emotion_check;
alter table public.notes add constraint notes_emotion_check check (emotion is null or emotion ~ '^[a-z_]{1,30}$');

commit;
