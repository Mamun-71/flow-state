-- DaybookLife: new habit kinds (Do by unit, Do by check, Avoid) and Emotions for notes.
-- Run once in the Supabase SQL editor, after 009_repeats.sql.
-- Converts what you already have; nothing is deleted. Safe to run twice.
--
--   Five prayers          → Do by unit, units Fajr, Dhuhr, Asr, Maghrib, Isha
--                           (on time and late both count as done)
--   Do, an amount ≤ 12    → Do by unit, units 1, 2, 3 … (e.g. 8 glasses)
--   Do, once or > 12      → Do by check
--   Avoid                 → Avoid (unchanged)
--   Note moods            → emotions (Great/Good → Joy, Okay → Calm, Low → Sad, Rough → Sorrow)

begin;

-- ─────────────────────────────────────────────────────────────
-- Habits
-- ─────────────────────────────────────────────────────────────

alter table public.habits add column if not exists units text[];
alter table public.habits drop constraint if exists habits_kind_check;

-- Prayer check-ins: {"fajr":"on_time","asr":"late",…} → {"done":[0,2]}
update public.habit_logs l
   set detail = jsonb_build_object('done', coalesce((
         select jsonb_agg(p.i - 1 order by p.i)
           from unnest(array['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) with ordinality as p(key, i)
          where l.detail ->> p.key in ('on_time', 'late')), '[]'::jsonb))
  from public.habits h
 where h.id = l.habit_id and h.kind = 'prayer';

update public.habit_logs l
   set value  = jsonb_array_length(l.detail -> 'done'),
       status = case
                  when l.status = 'rest' then 'rest'
                  when jsonb_array_length(l.detail -> 'done') = 5 then 'kept'
                  when jsonb_array_length(l.detail -> 'done') > 0 then 'partial'
                  else 'missed'
                end
  from public.habits h
 where h.id = l.habit_id and h.kind = 'prayer';

-- Small amounts (8 glasses): the count becomes that many units done.
update public.habit_logs l
   set detail = jsonb_build_object('done', coalesce((
         select jsonb_agg(g.n order by g.n) from generate_series(0, least(l.value, h.target) - 1) as g(n)), '[]'::jsonb))
  from public.habits h
 where h.id = l.habit_id and h.kind = 'do' and h.target between 2 and 12 and l.status <> 'rest';

update public.habits
   set kind = 'units', units = array['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'], target = 5
 where kind = 'prayer';

update public.habits
   set kind = 'units', units = (select array_agg(n::text order by n) from generate_series(1, target) as g(n))
 where kind = 'do' and target between 2 and 12;

update public.habits set kind = 'check', target = 1 where kind = 'do';

alter table public.habits add constraint habits_kind_check check (kind in ('units', 'check', 'avoid'));

alter table public.habits drop constraint if exists habits_units_check;
alter table public.habits add constraint habits_units_check check (
  (kind = 'units' and units is not null and cardinality(units) between 1 and 12 and target = cardinality(units))
  or (kind <> 'units' and units is null)
);

-- ─────────────────────────────────────────────────────────────
-- Notes: an emotion instead of a 1–5 mood (the old mood column is kept, untouched)
-- ─────────────────────────────────────────────────────────────

alter table public.notes add column if not exists emotion text;
alter table public.notes drop constraint if exists notes_emotion_check;
alter table public.notes add constraint notes_emotion_check check (emotion is null or emotion in (
  'joy', 'love', 'islamic', 'grateful', 'calm', 'hopeful', 'sad', 'sorrow', 'anxious', 'angry', 'tired'
));

update public.notes
   set emotion = case mood when 5 then 'joy' when 4 then 'joy' when 3 then 'calm' when 2 then 'sad' when 1 then 'sorrow' end
 where emotion is null and mood is not null;

commit;
