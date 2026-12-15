-- DaybookLife: faster pages.
-- Run once in the Supabase SQL editor, after 013_job_prep_category.sql. Safe to run twice.
-- Adds one read-only function and one index; no data changes.

begin;

-- The study totals shown in the timer bar on every page (today, this week, all time,
-- days studied, first day), added up here instead of sending every session to the app.
-- A session past midnight is split between the days, in the app's time zone.
-- security invoker: row-level security still limits it to the signed-in user's sessions.
create or replace function public.study_totals(p_today date, p_week_start date, p_tz text)
returns table (all_seconds double precision, today_seconds double precision, week_seconds double precision, active_days integer, first_day date)
language sql stable security invoker set search_path = ''
as $$
  with s as (
    select started_at, ended_at from public.time_sessions where ended_at is not null and ended_at > started_at
  ),
  parts as (
    select d::date as day,
      extract(epoch from least(s.ended_at, (d + interval '1 day') at time zone p_tz)
                       - greatest(s.started_at, d at time zone p_tz)) as secs
    from s
    cross join lateral generate_series(
      date_trunc('day', s.started_at at time zone p_tz),
      date_trunc('day', s.ended_at at time zone p_tz),
      interval '1 day'
    ) as d
  ),
  days as (
    select day, sum(secs) as secs from parts group by day
  )
  select
    coalesce((select sum(extract(epoch from ended_at - started_at)) from s), 0)::double precision,
    coalesce((select secs from days where day = p_today), 0)::double precision,
    coalesce((select sum(secs) from days where day between p_week_start and p_today), 0)::double precision,
    (select count(*) from days where secs >= 60)::integer,
    (select min(started_at at time zone p_tz)::date from s);
$$;

revoke execute on function public.study_totals(date, date, text) from public, anon;
grant execute on function public.study_totals(date, date, text) to authenticated;

-- "Sessions that touch this day/week": helps the end-of-session side of those lookups.
create index if not exists sessions_user_end_idx on public.time_sessions (user_id, ended_at);

commit;
