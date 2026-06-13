import { supabase } from './supabase';
import type {
  DbRecurringTransaction,
  RecurringInsert,
  RecurringUpdate,
  TransactionInsert,
} from './types';
import { createTransaction } from './transactions';

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Nicht angemeldet.');
  return data.user.id;
}

export async function listRecurring(): Promise<DbRecurringTransaction[]> {
  const { data, error } = await supabase
    .from('recurring_transactions')
    .select('*')
    .order('day_of_month', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function createRecurring(input: RecurringInsert): Promise<DbRecurringTransaction> {
  const user_id = await currentUserId();
  const { data, error } = await supabase
    .from('recurring_transactions')
    .insert({
      user_id,
      title: input.title,
      amount: input.amount,
      type: input.type,
      category_id: input.category_id ?? null,
      day_of_month: input.day_of_month,
      active: input.active ?? true,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateRecurring(
  id: string,
  patch: RecurringUpdate,
): Promise<DbRecurringTransaction> {
  const { data, error } = await supabase
    .from('recurring_transactions')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteRecurring(id: string): Promise<void> {
  const { error } = await supabase.from('recurring_transactions').delete().eq('id', id);
  if (error) throw error;
}

/**
 * Walks all active templates and fires any that are due.
 * "Due" = today's day of month >= template.day_of_month AND we haven't
 * fired yet this month for this template.
 *
 * Runs idempotently — safe to call on every app load.
 */
export async function fireDueRecurring(): Promise<number> {
  const list = await listRecurring();
  const today = new Date();
  const todayDay = today.getDate();
  const ymStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

  const monthDays = daysInMonth(today.getFullYear(), today.getMonth());
  let fired = 0;
  for (const r of list) {
    if (!r.active) continue;
    // Clamp day_of_month to the last day of the current month so e.g.
    // a "day 31" template still fires on Feb 28/29.
    const dueDay = Math.min(r.day_of_month, monthDays);
    if (todayDay < dueDay) continue;
    // Already fired this month?
    if (r.last_fired_on && r.last_fired_on.slice(0, 7) === ymStr) continue;

    // Build the transaction date — that month's due day at noon
    const fireDate = new Date(today.getFullYear(), today.getMonth(), dueDay, 12, 0, 0);

    const payload: TransactionInsert = {
      title: r.title,
      amount: Number(r.amount),
      type: r.type,
      category_id: r.category_id,
      account_id: null,
      date: fireDate.toISOString(),
    };
    try {
      await createTransaction(payload);
      await supabase
        .from('recurring_transactions')
        .update({ last_fired_on: today.toISOString().slice(0, 10) })
        .eq('id', r.id);
      fired += 1;
    } catch {
      // ignore per-template failures
    }
  }
  return fired;
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}
