import { supabase } from './supabase';
import type { DbTransaction, TransactionInsert, TransactionUpdate } from './types';

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Nicht angemeldet.');
  return data.user.id;
}

export async function listTransactions(): Promise<DbTransaction[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .order('date', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createTransaction(input: TransactionInsert): Promise<DbTransaction> {
  const user_id = await currentUserId();
  const payload = {
    user_id,
    title: input.title,
    amount: input.amount,
    type: input.type,
    category_id: input.category_id ?? null,
    account_id: input.account_id ?? null,
    date: input.date ?? new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from('transactions')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateTransaction(
  id: string,
  patch: TransactionUpdate,
): Promise<DbTransaction> {
  const { data, error } = await supabase
    .from('transactions')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteTransaction(id: string): Promise<void> {
  const { error } = await supabase.from('transactions').delete().eq('id', id);
  if (error) throw error;
}
