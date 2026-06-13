-- =====================================================================
-- Ledger · Phase 6 Migration
-- Investments become a pure inventory: monthly snapshots set by the user.
-- Movements no longer adjust the investment value automatically — they
-- only shift money in/out of the liquid account.
-- =====================================================================

-- ------------------------- investment_snapshots ----------------------
create table if not exists public.investment_snapshots (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  investment_id uuid not null references public.investments(id) on delete cascade,
  month         text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  value         numeric(14, 2) not null,
  created_at    timestamptz not null default now(),
  unique (user_id, investment_id, month)
);
create index if not exists investment_snapshots_user_month_idx
  on public.investment_snapshots(user_id, month desc);

alter table public.investment_snapshots enable row level security;

drop policy if exists "investment_snapshots_select" on public.investment_snapshots;
drop policy if exists "investment_snapshots_insert" on public.investment_snapshots;
drop policy if exists "investment_snapshots_update" on public.investment_snapshots;
drop policy if exists "investment_snapshots_delete" on public.investment_snapshots;
create policy "investment_snapshots_select" on public.investment_snapshots for select using (auth.uid() = user_id);
create policy "investment_snapshots_insert" on public.investment_snapshots for insert with check (auth.uid() = user_id);
create policy "investment_snapshots_update" on public.investment_snapshots for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "investment_snapshots_delete" on public.investment_snapshots for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.investment_snapshots to authenticated;

-- ------------------------- Migrate existing values -------------------
-- Copy current investments.value into a snapshot for the current month
-- so the new UI shows a sensible starting point.
insert into public.investment_snapshots (user_id, investment_id, month, value)
select i.user_id,
       i.id,
       to_char(now(), 'YYYY-MM'),
       i.value
  from public.investments i
 where i.value is not null
   and i.value <> 0
on conflict (user_id, investment_id, month) do nothing;

-- ------------------------- Updated movement RPC ----------------------
-- Bestandsaufnahme model: snapshot values are set by the user, NOT by
-- movements. Movement amount only shifts cash in/out of liquid:
--   amount > 0 = bought   → cash decreases (you spent money on the asset)
--   amount < 0 = sold     → cash increases (you got money back)
-- The investments.value column is no longer touched by RPC.
create or replace function public.apply_investment_movement(
  p_investment_id uuid,
  p_account_id    uuid,
  p_amount        numeric,
  p_date          timestamptz,
  p_note          text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_inv_user uuid;
  v_acc_user uuid;
  v_id uuid;
begin
  if v_uid is null then raise exception 'Nicht angemeldet.'; end if;

  select user_id into v_inv_user from public.investments where id = p_investment_id;
  if v_inv_user is null or v_inv_user <> v_uid then
    raise exception 'Investment nicht gefunden.';
  end if;

  if p_account_id is not null then
    select user_id into v_acc_user from public.accounts where id = p_account_id;
    if v_acc_user is null or v_acc_user <> v_uid then
      raise exception 'Konto nicht gefunden.';
    end if;
  end if;

  insert into public.investment_movements(user_id, investment_id, account_id, amount, date, note)
  values (v_uid, p_investment_id, p_account_id, p_amount, p_date, p_note)
  returning id into v_id;

  -- Only adjust the cash account. Position value comes from snapshots now.
  if p_account_id is not null then
    update public.accounts
       set balance = balance - p_amount
     where id = p_account_id;
  end if;

  return v_id;
end;
$$;

create or replace function public.revert_investment_movement(p_movement_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_user uuid;
  v_acc uuid;
  v_amt numeric;
begin
  if v_uid is null then raise exception 'Nicht angemeldet.'; end if;

  select user_id, account_id, amount
    into v_user, v_acc, v_amt
    from public.investment_movements where id = p_movement_id;

  if v_user is null or v_user <> v_uid then
    raise exception 'Bewegung nicht gefunden.';
  end if;

  if v_acc is not null then
    update public.accounts set balance = balance + v_amt where id = v_acc;
  end if;
  delete from public.investment_movements where id = p_movement_id;
end;
$$;
