-- FlowState: auto-generated job codes (Job#1, Job#2, …), per user.
-- Run once in the Supabase SQL editor, after 004_jobs.sql.
-- Safe whether or not 005_job_exam_dates.sql was run: it adds those columns if missing.

-- ── 005's columns, if not there yet ─────────────────────────
alter table public.job_applications
  add column if not exists exam_date     date,
  add column if not exists circular_url  text check (circular_url is null or (char_length(circular_url) <= 500 and circular_url ~* '^https?://')),
  add column if not exists notes         text check (notes is null or char_length(notes) <= 1000);

create index if not exists job_applications_user_exam_idx on public.job_applications (user_id, exam_date)
  where exam_date is not null;

-- ── The serial: 1, 2, 3 … per user, never reused ────────────
alter table public.job_applications add column if not exists serial integer;

-- Number existing jobs from 1, oldest first.
update public.job_applications j
   set serial = r.rn
  from (
    select id, row_number() over (partition by user_id order by created_at, id) as rn
      from public.job_applications
  ) r
 where j.id = r.id and j.serial is null;

alter table public.job_applications alter column serial set not null;
alter table public.job_applications
  add constraint job_applications_user_serial_key unique (user_id, serial);

-- New jobs get the next number: one more than the user's highest so far.
-- The lock makes two jobs added at the same moment get different numbers.
create or replace function public.assign_job_serial()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('job_serial:' || new.user_id::text));
    select coalesce(max(serial), 0) + 1 into new.serial
      from public.job_applications
     where user_id = new.user_id;
  else
    new.serial := old.serial; -- a job keeps its code forever
  end if;
  return new;
end $$;

create trigger job_applications_assign_serial
  before insert or update on public.job_applications
  for each row execute function public.assign_job_serial();

-- Make the new columns visible to the API right away.
notify pgrst, 'reload schema';
