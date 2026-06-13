-- =====================================================================
-- Ledger · Phase 5 Migration
-- Investments + atomic movement RPC.
-- Safe to run on an existing database.
-- =====================================================================

-- ------------------------- investments -------------------------------
create table if not exists public.investments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  type        text not null default 'etf'
              check (type in ('etf', 'stock', 'crypto', 'metal', 'other')),
  value       numeric(14, 2) not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists investments_user_idx on public.investments(user_id);

-- ------------------------- investment_movements ----------------------
-- amount > 0 = Kauf (Cash -, Position +)
-- amount < 0 = Verkauf (Cash +, Position -)
create table if not exists public.investment_movements (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  investment_id uuid not null references public.investments(id) on delete cascade,
  account_id    uuid references public.accounts(id) on delete set null,
  amount        numeric(14, 2) not null,
  date          timestamptz not null default now(),
  note          text,
  created_at    timestamptz not null default now()
);
create index if not exists investment_movements_user_date_idx
  on public.investment_movements(user_id, date desc);

-- ------------------------- RLS ---------------------------------------
alter table public.investments enable row level security;
alter table public.investment_movements enable row level security;

drop policy if exists "investments_select" on public.investments;
drop policy if exists "investments_insert" on public.investments;
drop policy if exists "investments_update" on public.investments;
drop policy if exists "investments_delete" on public.investments;
create policy "investments_select" on public.investments for select using (auth.uid() = user_id);
create policy "investments_insert" on public.investments for insert with check (auth.uid() = user_id);
create policy "investments_update" on public.investments for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "investments_delete" on public.investments for delete using (auth.uid() = user_id);

drop policy if exists "investment_movements_select" on public.investment_movements;
drop policy if exists "investment_movements_insert" on public.investment_movements;
drop policy if exists "investment_movements_update" on public.investment_movements;
drop policy if exists "investment_movements_delete" on public.investment_movements;
create policy "investment_movements_select" on public.investment_movements for select using (auth.uid() = user_id);
create policy "investment_movements_insert" on public.investment_movements for insert with check (auth.uid() = user_id);
create policy "investment_movements_update" on public.investment_movements for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "investment_movements_delete" on public.investment_movements for delete using (auth.uid() = user_id);

-- ------------------------- Role grants -------------------------------
grant select, insert, update, delete on public.investments          to authenticated;
grant select, insert, update, delete on public.investment_movements to authenticated;

-- ------------------------- Atomic Movement RPC -----------------------
-- One call → insert movement, adjust investment.value, adjust account.balance.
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

  update public.investments
     set value = value + p_amount
   where id = p_investment_id;

  if p_account_id is not null then
    update public.accounts
       set balance = balance - p_amount
     where id = p_account_id;
  end if;

  return v_id;
end;
$$;

revoke all on function public.apply_investment_movement(uuid, uuid, numeric, timestamptz, text) from public;
grant execute on function public.apply_investment_movement(uuid, uuid, numeric, timestamptz, text) to authenticated;

-- ------------------------- Atomic Movement Delete --------------------
create or replace function public.revert_investment_movement(p_movement_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_user uuid;
  v_inv uuid;
  v_acc uuid;
  v_amt numeric;
begin
  if v_uid is null then raise exception 'Nicht angemeldet.'; end if;

  select user_id, investment_id, account_id, amount
    into v_user, v_inv, v_acc, v_amt
    from public.investment_movements where id = p_movement_id;

  if v_user is null or v_user <> v_uid then
    raise exception 'Bewegung nicht gefunden.';
  end if;

  update public.investments set value = value - v_amt where id = v_inv;
  if v_acc is not null then
    update public.accounts set balance = balance + v_amt where id = v_acc;
  end if;
  delete from public.investment_movements where id = p_movement_id;
end;
$$;

revoke all on function public.revert_investment_movement(uuid) from public;
grant execute on function public.revert_investment_movement(uuid) to authenticated;
