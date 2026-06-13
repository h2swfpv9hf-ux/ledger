import { supabase } from './supabase';
import type {
  DbInvestment,
  DbInvestmentMovement,
  DbInvestmentSnapshot,
  InvestmentInsert,
  InvestmentMovementInsert,
  InvestmentSnapshotInsert,
  InvestmentUpdate,
} from './types';

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Nicht angemeldet.');
  return data.user.id;
}

// =====================================================================
// Investments (positions — just a name)
// =====================================================================

export async function listInvestments(): Promise<DbInvestment[]> {
  const { data, error } = await supabase
    .from('investments')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function createInvestment(input: InvestmentInsert): Promise<DbInvestment> {
  const user_id = await currentUserId();
  const { data, error } = await supabase
    .from('investments')
    .insert({
      user_id,
      name: input.name,
      type: input.type ?? 'other',
      value: 0,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateInvestment(
  id: string,
  patch: InvestmentUpdate,
): Promise<DbInvestment> {
  const { data, error } = await supabase
    .from('investments')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteInvestment(id: string): Promise<void> {
  const { error } = await supabase.from('investments').delete().eq('id', id);
  if (error) throw error;
}

// =====================================================================
// Snapshots (monthly inventory values)
// =====================================================================

export async function listSnapshots(): Promise<DbInvestmentSnapshot[]> {
  const { data, error } = await supabase
    .from('investment_snapshots')
    .select('*')
    .order('month', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function upsertSnapshot(
  input: InvestmentSnapshotInsert,
): Promise<DbInvestmentSnapshot> {
  const user_id = await currentUserId();
  const { data, error } = await supabase
    .from('investment_snapshots')
    .upsert(
      {
        user_id,
        investment_id: input.investment_id,
        month: input.month,
        value: input.value,
      },
      { onConflict: 'user_id,investment_id,month' },
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSnapshot(id: string): Promise<void> {
  const { error } = await supabase.from('investment_snapshots').delete().eq('id', id);
  if (error) throw error;
}

// =====================================================================
// Movements (cash flow only — does NOT touch position value)
// =====================================================================

export async function listMovements(): Promise<DbInvestmentMovement[]> {
  const { data, error } = await supabase
    .from('investment_movements')
    .select('*')
    .order('date', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function applyMovement(input: InvestmentMovementInsert): Promise<void> {
  const { error } = await supabase.rpc('apply_investment_movement', {
    p_investment_id: input.investment_id,
    p_account_id: input.account_id,
    p_amount: input.amount,
    p_date: input.date ?? new Date().toISOString(),
    p_note: input.note ?? null,
  });
  if (error) throw error;
}

export async function revertMovement(movementId: string): Promise<void> {
  const { error } = await supabase.rpc('revert_investment_movement', {
    p_movement_id: movementId,
  });
  if (error) throw error;
}
