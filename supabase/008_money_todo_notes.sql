-- FlowState: Money, To-Do and Daily Notes modules.
-- Run once in the Supabase SQL editor, after 007_habits.sql.
-- Only adds new tables: nothing existing is changed.

-- ─────────────────────────────────────────────────────────────
-- Money: accounts, categories, entries (income / expense / transfer), budgets
-- Amounts are whole poisha (1 taka = 100 poisha) so totals never drift.
-- ─────────────────────────────────────────────────────────────

create table public.money_accounts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users on delete cascade,
  name            text not null check (char_length(name) between 1 and 60),
  kind            text not null default 'cash' check (kind in ('cash', 'mfs', 'bank', 'card', 'savings')),
  opening_poisha  bigint not null default 0,
  color           text,
  sort_order      integer not null default 0,
  archived_at     timestamptz,
  created_at      timestamptz not null default now(),
  unique (id, user_id)
);

create table public.money_categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  kind        text not null check (kind in ('income', 'expense')),
  color       text,
  created_at  timestamptz not null default now(),
  unique (user_id, kind, name),
  unique (id, user_id)
);

create table public.money_entries (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  kind           text not null check (kind in ('income', 'expense', 'transfer')),
  amount_poisha  bigint not null check (amount_poisha > 0),
  fee_poisha     bigint not null default 0 check (fee_poisha >= 0),
  account_id     uuid not null,
  to_account_id  uuid,
  category_id    uuid,
  day            date not null,
  note           text check (note is null or char_length(note) <= 300),
  created_at     timestamptz not null default now(),
  check ((kind = 'transfer') = (to_account_id is not null)),
  check (kind = 'transfer' or fee_poisha = 0),
  check (to_account_id is null or to_account_id <> account_id),
  foreign key (account_id, user_id)    references public.money_accounts (id, user_id) on delete restrict,
  foreign key (to_account_id, user_id) references public.money_accounts (id, user_id) on delete restrict,
  foreign key (category_id, user_id)   references public.money_categories (id, user_id) on delete restrict
);

create table public.money_budgets (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  category_id   uuid not null,
  limit_poisha  bigint not null check (limit_poisha > 0),
  created_at    timestamptz not null default now(),
  -- one monthly limit per category (applies to every month until changed)
  unique (user_id, category_id),
  foreign key (category_id, user_id) references public.money_categories (id, user_id) on delete cascade
);

create index money_entries_user_day on public.money_entries (user_id, day desc);
create index money_entries_account  on public.money_entries (account_id);
create index money_entries_to_acct  on public.money_entries (to_account_id);
create index money_entries_category on public.money_entries (category_id);

-- ─────────────────────────────────────────────────────────────
-- To-Do: everyday tasks with priority and due date (separate from study tasks)
-- ─────────────────────────────────────────────────────────────

create table public.todos (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  title         text not null check (char_length(title) between 1 and 200),
  notes         text check (notes is null or char_length(notes) <= 2000),
  -- 0 none · 1 low · 2 medium · 3 high
  priority      smallint not null default 0 check (priority between 0 and 3),
  due_date      date,
  completed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index todos_user_open on public.todos (user_id, completed_at, due_date);

create trigger todos_touch_updated_at
  before update on public.todos
  for each row execute function public.touch_updated_at();

-- ─────────────────────────────────────────────────────────────
-- Daily Notes: notes for a day, with optional mood; #hashtags in the text are tags
-- ─────────────────────────────────────────────────────────────

create table public.notes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  day         date not null,
  title       text not null default '' check (char_length(title) <= 200),
  body        text not null default '' check (char_length(body) <= 50000),
  mood        smallint check (mood between 1 and 5),
  pinned      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index notes_user_day on public.notes (user_id, day desc);

create trigger notes_touch_updated_at
  before update on public.notes
  for each row execute function public.touch_updated_at();

-- ─────────────────────────────────────────────────────────────
-- Row Level Security: every row belongs to one user
-- ─────────────────────────────────────────────────────────────

alter table public.money_accounts   enable row level security;
alter table public.money_categories enable row level security;
alter table public.money_entries    enable row level security;
alter table public.money_budgets    enable row level security;
alter table public.todos            enable row level security;
alter table public.notes            enable row level security;

create policy "own money accounts"   on public.money_accounts   for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own money categories" on public.money_categories for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own money entries"    on public.money_entries    for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own money budgets"    on public.money_budgets    for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own todos"            on public.todos            for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own notes"            on public.notes            for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
