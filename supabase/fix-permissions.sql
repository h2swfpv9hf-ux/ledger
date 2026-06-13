-- =====================================================================
-- Ledger · Permission Fix
-- Run this in the Supabase SQL Editor if you see
--   "permission denied for table transactions"
-- (or for any other Ledger table).
--
-- This does NOT change RLS. It only grants the table-level privileges
-- that the `authenticated` Postgres role needs *before* RLS is evaluated.
-- =====================================================================

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on public.accounts     to authenticated;
grant select, insert, update, delete on public.categories   to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.budgets      to authenticated;

-- Apply to any future tables in this schema as well.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
