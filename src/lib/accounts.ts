import { supabase } from './supabase';
import type { AccountInsert, AccountUpdate, DbAccount } from './types';

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Nicht angemeldet.');
  return data.user.id;
}

export async function listAccounts(): Promise<DbAccount[]> {
  const { data, error } = await supabase
    .from('accounts')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function createAccount(input: AccountInsert): Promise<DbAccount> {
  const user_id = await currentUserId();
  const payload = {
    user_id,
    name: input.name,
    type: input.type ?? 'bank',
    balance: input.balance,
    // Freeze the starting point so Ledger can auto-compute liquid going forward
    initial_balance: input.balance,
  };
  const { data, error } = await supabase
    .from('accounts')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateAccount(id: string, patch: AccountUpdate): Promise<DbAccount> {
  const { data, error } = await supabase
    .from('accounts')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteAccount(id: string): Promise<void> {
  const { error } = await supabase.from('accounts').delete().eq('id', id);
  if (error) throw error;
}
