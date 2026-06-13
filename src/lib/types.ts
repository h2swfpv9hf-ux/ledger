/**
 * DB row shapes for the public schema.
 * Mirror of supabase/schema.sql.
 */

export type TransactionType = 'income' | 'expense';

export type AccountType = 'bank' | 'cash' | 'savings' | 'investment' | 'other';

export interface DbAccount {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  /** User-entered current real balance (used for reconciliation comparison). */
  balance: number;
  /** Frozen starting point used by Ledger to compute liquid auto-magically. */
  initial_balance: number;
  /** Legacy column from Phase 7 — kept for back-compat, unused going forward. */
  real_balance: number | null;
  created_at: string;
}

export interface DbCategory {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  color: string;
  created_at: string;
}

export interface DbTransaction {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category_id: string | null;
  account_id: string | null;
  date: string;
  created_at: string;
}

export interface DbBudget {
  id: string;
  user_id: string;
  category_id: string | null;
  monthly_limit: number;
  month: string;
  created_at: string;
}

export type InvestmentType = 'etf' | 'stock' | 'crypto' | 'metal' | 'other';

export interface DbInvestment {
  id: string;
  user_id: string;
  name: string;
  type: InvestmentType;
  value: number;
  created_at: string;
}

export interface DbInvestmentMovement {
  id: string;
  user_id: string;
  investment_id: string;
  account_id: string | null;
  amount: number;
  date: string;
  note: string | null;
  created_at: string;
}

export type InvestmentInsert = { name: string; type?: InvestmentType };
export type InvestmentUpdate = Partial<InvestmentInsert>;

export interface DbInvestmentSnapshot {
  id: string;
  user_id: string;
  investment_id: string;
  month: string;        // YYYY-MM
  value: number;
  created_at: string;
}

export interface InvestmentSnapshotInsert {
  investment_id: string;
  month: string;
  value: number;
}

// =====================================================================
// Recurring transactions (Templates that auto-fire monthly)
// =====================================================================

export interface DbRecurringTransaction {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category_id: string | null;
  day_of_month: number;
  active: boolean;
  last_fired_on: string | null; // YYYY-MM-DD
  created_at: string;
}

export interface RecurringInsert {
  title: string;
  amount: number;
  type: TransactionType;
  category_id?: string | null;
  day_of_month: number;
  active?: boolean;
}
export type RecurringUpdate = Partial<RecurringInsert>;

export interface InvestmentMovementInsert {
  investment_id: string;
  account_id: string | null;
  amount: number;
  date?: string;
  note?: string | null;
}

// ---- Insert / Update payload shapes -----------------------------------

export type AccountInsert = Pick<DbAccount, 'name' | 'balance'> & {
  type?: AccountType;
  real_balance?: number | null;
};
export type AccountUpdate = Partial<AccountInsert>;

export type CategoryInsert = Pick<DbCategory, 'name' | 'icon' | 'color'>;
export type CategoryUpdate = Partial<CategoryInsert>;

export interface TransactionInsert {
  title: string;
  amount: number;
  type: TransactionType;
  category_id?: string | null;
  account_id?: string | null;
  date?: string;
}
export type TransactionUpdate = Partial<TransactionInsert>;

export interface BudgetInsert {
  category_id: string | null;
  monthly_limit: number;
  month: string;
}
export type BudgetUpdate = Partial<BudgetInsert>;

// ---- Typed Database for createClient<Database>() ----------------------
// Minimal shape — only the parts we actually use.

export interface Database {
  public: {
    Tables: {
      accounts: {
        Row: DbAccount;
        Insert: Omit<DbAccount, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<DbAccount>;
      };
      categories: {
        Row: DbCategory;
        Insert: Omit<DbCategory, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<DbCategory>;
      };
      transactions: {
        Row: DbTransaction;
        Insert: Omit<DbTransaction, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<DbTransaction>;
      };
      budgets: {
        Row: DbBudget;
        Insert: Omit<DbBudget, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<DbBudget>;
      };
    };
  };
}
