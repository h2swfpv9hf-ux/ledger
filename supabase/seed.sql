-- =====================================================================
-- Ledger · Seed function
-- Creates demo categories + accounts + transactions for a given user.
-- Usage (in Supabase SQL Editor while logged in as that user):
--   select public.seed_demo_data(auth.uid());
-- Or, to seed any user from a service-role context:
--   select public.seed_demo_data('00000000-0000-0000-0000-000000000000');
-- =====================================================================

create or replace function public.seed_demo_data(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_giro         uuid;
  v_savings      uuid;
  v_cash         uuid;

  v_food         uuid;
  v_transport    uuid;
  v_shopping     uuid;
  v_entertain    uuid;
  v_salary       uuid;
  v_housing      uuid;
  v_subscription uuid;
  v_savings_cat  uuid;
begin
  -- Accounts -----------------------------------------------------------
  insert into public.accounts(user_id, name, type, balance) values
    (p_user_id, 'Girokonto', 'bank',    4280.55) returning id into v_giro;
  insert into public.accounts(user_id, name, type, balance) values
    (p_user_id, 'Sparkonto', 'savings', 7420.00) returning id into v_savings;
  insert into public.accounts(user_id, name, type, balance) values
    (p_user_id, 'Cash',      'cash',     320.00) returning id into v_cash;

  -- Categories ---------------------------------------------------------
  insert into public.categories(user_id, name, icon, color) values
    (p_user_id, 'Essen',        'food',         '#FFB547') returning id into v_food;
  insert into public.categories(user_id, name, icon, color) values
    (p_user_id, 'Transport',    'transport',    '#4F7CFF') returning id into v_transport;
  insert into public.categories(user_id, name, icon, color) values
    (p_user_id, 'Shopping',     'shopping',     '#FF5C7C') returning id into v_shopping;
  insert into public.categories(user_id, name, icon, color) values
    (p_user_id, 'Freizeit',     'entertainment','#B47CFF') returning id into v_entertain;
  insert into public.categories(user_id, name, icon, color) values
    (p_user_id, 'Gehalt',       'salary',       '#22D3A8') returning id into v_salary;
  insert into public.categories(user_id, name, icon, color) values
    (p_user_id, 'Wohnen',       'housing',      '#00D4FF') returning id into v_housing;
  insert into public.categories(user_id, name, icon, color) values
    (p_user_id, 'Abos',         'subscription', '#FFD447') returning id into v_subscription;
  insert into public.categories(user_id, name, icon, color) values
    (p_user_id, 'Sparen',       'savings',      '#5CFFCB') returning id into v_savings_cat;

  -- Transactions (last ~10 days) --------------------------------------
  insert into public.transactions(user_id, title, amount, type, category_id, account_id, date) values
    (p_user_id, 'Gehalt',          4280.00, 'income',  v_salary,       v_giro, now() - interval '10 days'),
    (p_user_id, 'Miete Juni',      1240.00, 'expense', v_housing,      v_giro, now() - interval '9 days'),
    (p_user_id, 'Sparplan ETF',     400.00, 'expense', v_savings_cat,  v_giro, now() - interval '9 days'),
    (p_user_id, 'Netflix',           13.99, 'expense', v_subscription, v_giro, now() - interval '9 days'),
    (p_user_id, 'Freelance',        620.00, 'income',  v_salary,       v_giro, now() - interval '7 days'),
    (p_user_id, 'BVG Ticket',        49.00, 'expense', v_transport,    v_giro, now() - interval '6 days'),
    (p_user_id, 'Apotheke',          22.40, 'expense', v_food,         v_giro, now() - interval '6 days'),
    (p_user_id, 'Sneaker',          129.90, 'expense', v_shopping,     v_giro, now() - interval '5 days'),
    (p_user_id, 'Kino',              24.50, 'expense', v_entertain,    v_giro, now() - interval '4 days'),
    (p_user_id, 'Spotify',           17.99, 'expense', v_subscription, v_giro, now() - interval '3 days'),
    (p_user_id, 'Wocheneinkauf',     63.42, 'expense', v_food,         v_giro, now() - interval '2 days'),
    (p_user_id, 'Brunch',            28.80, 'expense', v_food,         v_cash, now() - interval '1 day');

  -- Budgets (current month) -------------------------------------------
  insert into public.budgets(user_id, category_id, monthly_limit, month) values
    (p_user_id, v_food,         450.00, to_char(now(), 'YYYY-MM')),
    (p_user_id, v_transport,    120.00, to_char(now(), 'YYYY-MM')),
    (p_user_id, v_shopping,     250.00, to_char(now(), 'YYYY-MM')),
    (p_user_id, v_entertain,    200.00, to_char(now(), 'YYYY-MM')),
    (p_user_id, v_subscription,  60.00, to_char(now(), 'YYYY-MM'));
end;
$$;
