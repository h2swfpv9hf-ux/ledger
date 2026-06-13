import { supabase } from './supabase';
import type { BudgetInsert, BudgetUpdate, DbBudget } from './types';

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Nicht angemeldet.');
  return data.user.id;
}

export function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export async function listBudgets(month?: string): Promise<DbBudget[]> {
  let q = supabase.from('budgets').select('*').order('created_at', { ascending: true });
  if (month) q = q.eq('month', month);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function createBudget(input: BudgetInsert): Promise<DbBudget> {
  const user_id = await currentUserId();
  const { data, error } = await supabase
    .from('budgets')
    .insert({ ...input, user_id })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateBudget(id: string, patch: BudgetUpdate): Promise<DbBudget> {
  const { data, error } = await supabase
    .from('budgets')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteBudget(id: string): Promise<void> {
  const { error } = await supabase.from('budgets').delete().eq('id', id);
  if (error) throw error;
}
