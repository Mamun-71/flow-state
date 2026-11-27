-- FlowState: exam dates, circular links and notes for job applications.
-- Run once in the Supabase SQL editor, after 004_jobs.sql.

alter table public.job_applications
  add column exam_date     date,
  add column circular_url  text check (circular_url is null or (char_length(circular_url) <= 500 and circular_url ~* '^https?://')),
  add column notes         text check (notes is null or char_length(notes) <= 1000);

create index job_applications_user_exam_idx on public.job_applications (user_id, exam_date)
  where exam_date is not null;

-- Make the new columns visible to the API right away.
notify pgrst, 'reload schema';
