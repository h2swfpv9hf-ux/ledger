-- =====================================================================
-- Ledger · Phase 2 Schema
-- Run in Supabase SQL Editor on a fresh project.
-- =====================================================================

-- ------------------------- Extensions --------------------------------
create extension if not exists "pgcrypto";

-- =====================================================================
-- TABLES
-- =====================================================================

-- ------------------------- accounts ----------------------------------
create table if not exists public.accounts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  type        text not null default 'bank'
              check (type in ('bank', 'cash', 'savings', 'investment', 'other')),
  balance     numeric(14, 2) not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists accounts_user_idx on public.accounts(user_id);

-- ------------------------- categories --------------------------------
create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  icon        text not null default 'other',
  color       text not null default '#8B92A9',
  created_at  timestamptz not null default now()
);
create index if not exists categories_user_idx on public.categories(user_id);

-- ------------------------- transactions ------------------------------
create table if not exists public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null,
  amount      numeric(14, 2) not null check (amount >= 0),
  type        text not null check (type in ('income', 'expense')),
  category_id uuid references public.categories(id) on delete set null,
  account_id  uuid references public.accounts(id) on delete set null,
  date        timestamptz not null default now(),
  created_at  timestamptz not null default now()
);
create index if not exists transactions_user_date_idx
  on public.transactions(user_id, date desc);

-- ------------------------- budgets -----------------------------------
create table if not exists public.budgets (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  category_id   uuid references public.categories(id) on delete cascade,
  monthly_limit numeric(14, 2) not null check (monthly_limit >= 0),
  month         text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  created_at    timestamptz not null default now(),
  unique (user_id, category_id, month)
);
create index if not exists budgets_user_month_idx on public.budgets(user_id, month);

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================

alter table public.accounts     enable row level security;
alter table public.categories   enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets      enable row level security;

-- ------------------------- accounts policies -------------------------
drop policy if exists "accounts_select" on public.accounts;
drop policy if exists "accounts_insert" on public.accounts;
drop policy if exists "accounts_update" on public.accounts;
drop policy if exists "accounts_delete" on public.accounts;

create policy "accounts_select" on public.accounts
  for select using (auth.uid() = user_id);
create policy "accounts_insert" on public.accounts
  for insert with check (auth.uid() = user_id);
create policy "accounts_update" on public.accounts
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "accounts_delete" on public.accounts
  for delete using (auth.uid() = user_id);

-- ------------------------- categories policies -----------------------
drop policy if exists "categories_select" on public.categories;
drop policy if exists "categories_insert" on public.categories;
drop policy if exists "categories_update" on public.categories;
drop policy if exists "categories_delete" on public.categories;

create policy "categories_select" on public.categories
  for select using (auth.uid() = user_id);
create policy "categories_insert" on public.categories
  for insert with check (auth.uid() = user_id);
create policy "categories_update" on public.categories
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "categories_delete" on public.categories
  for delete using (auth.uid() = user_id);

-- ------------------------- transactions policies ---------------------
drop policy if exists "transactions_select" on public.transactions;
drop policy if exists "transactions_insert" on public.transactions;
drop policy if exists "transactions_update" on public.transactions;
drop policy if exists "transactions_delete" on public.transactions;

create policy "transactions_select" on public.transactions
  for select using (auth.uid() = user_id);
create policy "transactions_insert" on public.transactions
  for insert with check (auth.uid() = user_id);
create policy "transactions_update" on public.transactions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "transactions_delete" on public.transactions
  for delete using (auth.uid() = user_id);

-- ------------------------- budgets policies --------------------------
drop policy if exists "budgets_select" on public.budgets;
drop policy if exists "budgets_insert" on public.budgets;
drop policy if exists "budgets_update" on public.budgets;
drop policy if exists "budgets_delete" on public.budgets;

create policy "budgets_select" on public.budgets
  for select using (auth.uid() = user_id);
create policy "budgets_insert" on public.budgets
  for insert with check (auth.uid() = user_id);
create policy "budgets_update" on public.budgets
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "budgets_delete" on public.budgets
  for delete using (auth.uid() = user_id);

-- =====================================================================
-- ROLE GRANTS
-- RLS controls *rows*, but Postgres still requires GRANTs at table level
-- for the `authenticated` role. Without these you get
--   "permission denied for table <name>"
-- before RLS is even evaluated.
-- =====================================================================

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on public.accounts     to authenticated;
grant select, insert, update, delete on public.categories   to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.budgets      to authenticated;

-- Future-proof: tables added later in this session also get the grant.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
