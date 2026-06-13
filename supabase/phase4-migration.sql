-- =====================================================================
-- Ledger · Phase 4 Migration
-- Adds account.type for Bank / Cash / Sparkonto / Investment classification.
-- Safe to run on an existing database.
-- =====================================================================

alter table public.accounts
  add column if not exists type text not null default 'bank'
  check (type in ('bank', 'cash', 'savings', 'investment', 'other'));

-- Existing rows default to 'bank' — adjust manually if needed.
