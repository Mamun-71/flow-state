-- DaybookLife: repeating to-dos and repeating money entries (rent, bills, salary).
-- Run once in the Supabase SQL editor, after 008_money_todo_notes.sql.
-- Only adds: two columns on todos, one on money_entries, and one new table.
-- Safe to run twice.

-- ─────────────────────────────────────────────────────────────
-- To-Do: a repeat rule. Ticking off a repeating to-do creates the next one;
-- spawned_from links that next one back, so un-ticking can take it away again.
-- ─────────────────────────────────────────────────────────────

alter table public.todos
  add column if not exists repeat text check (repeat in ('daily', 'weekly', 'monthly', 'yearly')),
  add column if not exists spawned_from uuid references public.todos (id) on delete set null;

-- One "next" per to-do, even if it's ticked twice at the same moment.
create unique index if not exists todos_spawned_from_key on public.todos (spawned_from);

-- ─────────────────────────────────────────────────────────────
-- Money: a repeating entry is a template. The app adds an entry for every date
-- that has come (next_day) and moves next_day on. anchor_day keeps "the 31st"
-- as the 31st, even after a short month.
-- ─────────────────────────────────────────────────────────────

create table if not exists public.money_recurring (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  kind           text not null check (kind in ('income', 'expense', 'transfer')),
  amount_poisha  bigint not null check (amount_poisha > 0),
  fee_poisha     bigint not null default 0 check (fee_poisha >= 0),
  account_id     uuid not null,
  to_account_id  uuid,
  category_id    uuid,
  note           text check (note is null or char_length(note) <= 300),
  every          text not null check (every in ('weekly', 'monthly', 'yearly')),
  anchor_day     smallint not null check (anchor_day between 1 and 31),
  next_day       date not null,
  created_at     timestamptz not null default now(),
  check ((kind = 'transfer') = (to_account_id is not null)),
  check (kind = 'transfer' or fee_poisha = 0),
  check (to_account_id is null or to_account_id <> account_id),
  unique (id, user_id),
  foreign key (account_id, user_id)    references public.money_accounts (id, user_id) on delete cascade,
  foreign key (to_account_id, user_id) references public.money_accounts (id, user_id) on delete cascade,
  foreign key (category_id, user_id)   references public.money_categories (id, user_id) on delete cascade
);

create index if not exists money_recurring_user_next on public.money_recurring (user_id, next_day);

alter table public.money_recurring enable row level security;

drop policy if exists "own money recurring" on public.money_recurring;
create policy "own money recurring" on public.money_recurring for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Entries remember which template made them. Stopping a repeat keeps its entries.
alter table public.money_entries
  add column if not exists recurring_id uuid references public.money_recurring (id) on delete set null;

-- Never two entries from one template on one day, however many tabs are open.
-- (Ordinary entries have no template, and NULLs never clash.)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'money_entries_recurring_day_key') then
    alter table public.money_entries add constraint money_entries_recurring_day_key unique (recurring_id, day);
  end if;
end $$;
