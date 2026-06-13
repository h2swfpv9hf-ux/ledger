import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createTransaction as apiCreateTransaction,
  deleteTransaction as apiDeleteTransaction,
  updateTransaction as apiUpdateTransaction,
  listTransactions,
} from '../lib/transactions';
import { listCategories } from '../lib/categories';
import { listAccounts } from '../lib/accounts';
import { listBudgets, currentMonth } from '../lib/budgets';
import { fireDueRecurring } from '../lib/recurring';
import {
  applyMovement as apiApplyMovement,
  listInvestments,
  listMovements,
  listSnapshots,
  revertMovement as apiRevertMovement,
} from '../lib/investments';
import type {
  DbAccount,
  DbBudget,
  DbCategory,
  DbInvestment,
  DbInvestmentMovement,
  DbInvestmentSnapshot,
  DbTransaction,
  InvestmentMovementInsert,
  TransactionInsert,
} from '../lib/types';
import { useAuth } from './AuthContext';

// =====================================================================
// Three independent slices to prevent unrelated re-renders.
// A component subscribing to Transactions never re-renders because
// Categories or Accounts changed (and vice versa).
// =====================================================================

interface TransactionsSlice {
  transactions: DbTransaction[];
  loading: boolean;
  addTransaction: (input: TransactionInsert) => Promise<void>;
  editTransaction: (id: string, patch: TransactionInsert) => Promise<void>;
  removeTransaction: (id: string) => Promise<void>;
  refetch: () => Promise<void>;
}

interface CategoriesSlice {
  categories: DbCategory[];
  categoriesById: Record<string, DbCategory>;
  loading: boolean;
  refetch: () => Promise<void>;
}

interface AccountsSlice {
  accounts: DbAccount[];
  accountsById: Record<string, DbAccount>;
  loading: boolean;
  refetch: () => Promise<void>;
}

interface BudgetsSlice {
  budgets: DbBudget[];
  loading: boolean;
  refetch: () => Promise<void>;
}

interface InvestmentsSlice {
  investments: DbInvestment[];
  movements: DbInvestmentMovement[];
  snapshots: DbInvestmentSnapshot[];
  loading: boolean;
  refetch: () => Promise<void>;
  applyMovement: (input: InvestmentMovementInsert) => Promise<void>;
  revertMovement: (id: string) => Promise<void>;
  /** Sum of latest snapshot ≤ month for each investment. month = YYYY-MM. */
  totalInvestedAt: (month: string) => number;
  /** Total at the *current* month (or earlier latest snapshot per investment). */
  totalInvested: number;
}

const TransactionsCtx = createContext<TransactionsSlice | undefined>(undefined);
const CategoriesCtx = createContext<CategoriesSlice | undefined>(undefined);
const AccountsCtx = createContext<AccountsSlice | undefined>(undefined);
const BudgetsCtx = createContext<BudgetsSlice | undefined>(undefined);
const InvestmentsCtx = createContext<InvestmentsSlice | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [transactions, setTransactions] = useState<DbTransaction[]>([]);
  const [categories, setCategories] = useState<DbCategory[]>([]);
  const [accounts, setAccounts] = useState<DbAccount[]>([]);
  const [budgets, setBudgets] = useState<DbBudget[]>([]);
  const [investments, setInvestments] = useState<DbInvestment[]>([]);
  const [movements, setMovements] = useState<DbInvestmentMovement[]>([]);
  const [snapshots, setSnapshots] = useState<DbInvestmentSnapshot[]>([]);

  const [loadingTx, setLoadingTx] = useState(true);
  const [loadingCat, setLoadingCat] = useState(true);
  const [loadingAcc, setLoadingAcc] = useState(true);
  const [loadingBud, setLoadingBud] = useState(true);
  const [loadingInv, setLoadingInv] = useState(true);

  /** Track which user the cached data belongs to. Used to skip duplicate
   *  refetches if a re-render fires after data was already loaded. */
  const loadedFor = useRef<string | null>(null);

  // ---------- Refetchers (stable refs) -------------------------------

  const refetchTx = useCallback(async () => {
    if (!userId) return;
    setLoadingTx(true);
    try {
      setTransactions(await listTransactions());
    } finally {
      setLoadingTx(false);
    }
  }, [userId]);

  const refetchCat = useCallback(async () => {
    if (!userId) return;
    setLoadingCat(true);
    try {
      setCategories(await listCategories());
    } finally {
      setLoadingCat(false);
    }
  }, [userId]);

  const refetchAcc = useCallback(async () => {
    if (!userId) return;
    setLoadingAcc(true);
    try {
      setAccounts(await listAccounts());
    } finally {
      setLoadingAcc(false);
    }
  }, [userId]);

  const refetchBud = useCallback(async () => {
    if (!userId) return;
    setLoadingBud(true);
    try {
      setBudgets(await listBudgets(currentMonth()));
    } finally {
      setLoadingBud(false);
    }
  }, [userId]);

  const refetchInv = useCallback(async () => {
    if (!userId) return;
    setLoadingInv(true);
    try {
      const [inv, mov, snap] = await Promise.all([
        listInvestments(),
        listMovements(),
        listSnapshots(),
      ]);
      setInvestments(inv);
      setMovements(mov);
      setSnapshots(snap);
    } finally {
      setLoadingInv(false);
    }
  }, [userId]);

  const applyMovement = useCallback(
    async (input: InvestmentMovementInsert) => {
      await apiApplyMovement(input);
      // Movement affects both investments and accounts — refresh both.
      await Promise.all([refetchInv(), refetchAcc()]);
    },
    [refetchInv, refetchAcc],
  );

  const revertMovement = useCallback(
    async (id: string) => {
      await apiRevertMovement(id);
      await Promise.all([refetchInv(), refetchAcc()]);
    },
    [refetchInv, refetchAcc],
  );

  // ---------- Mutations (optimistic) ---------------------------------

  const addTransaction = useCallback(
    async (input: TransactionInsert) => {
      if (!userId) throw new Error('Nicht angemeldet.');
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const optimistic: DbTransaction = {
        id: tempId,
        user_id: userId,
        title: input.title,
        amount: input.amount,
        type: input.type,
        category_id: input.category_id ?? null,
        account_id: input.account_id ?? null,
        date: input.date ?? new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
      setTransactions((prev) => [optimistic, ...prev]);
      try {
        const real = await apiCreateTransaction(input);
        setTransactions((prev) => prev.map((t) => (t.id === tempId ? real : t)));
      } catch (e) {
        setTransactions((prev) => prev.filter((t) => t.id !== tempId));
        throw e;
      }
    },
    [userId],
  );

  const editTransaction = useCallback(
    async (id: string, patch: TransactionInsert) => {
      let snapshot: DbTransaction[] = [];
      const optimisticPatch: Partial<DbTransaction> = {
        title: patch.title,
        amount: patch.amount,
        type: patch.type,
        category_id: patch.category_id ?? null,
        account_id: patch.account_id ?? null,
        date: patch.date ?? new Date().toISOString(),
      };
      setTransactions((prev) => {
        snapshot = prev;
        return prev.map((t) => (t.id === id ? { ...t, ...optimisticPatch } : t));
      });
      try {
        const real = await apiUpdateTransaction(id, optimisticPatch);
        setTransactions((prev) => prev.map((t) => (t.id === id ? real : t)));
      } catch (e) {
        setTransactions(snapshot);
        throw e;
      }
    },
    [],
  );

  const removeTransaction = useCallback(async (id: string) => {
    let snapshot: DbTransaction[] = [];
    setTransactions((prev) => {
      snapshot = prev;
      return prev.filter((t) => t.id !== id);
    });
    try {
      await apiDeleteTransaction(id);
    } catch (e) {
      setTransactions(snapshot);
      throw e;
    }
  }, []);

  // ---------- Initial load on user change ----------------------------

  useEffect(() => {
    if (!userId) {
      setTransactions([]);
      setCategories([]);
      setAccounts([]);
      setBudgets([]);
      setInvestments([]);
      setMovements([]);
      setSnapshots([]);
      setLoadingTx(false);
      setLoadingCat(false);
      setLoadingAcc(false);
      setLoadingBud(false);
      setLoadingInv(false);
      loadedFor.current = null;
      return;
    }
    if (loadedFor.current === userId) return;
    loadedFor.current = userId;
    // Fire any due recurring templates first, THEN load transactions so
    // newly fired entries land in the cache.
    (async () => {
      try {
        const fired = await fireDueRecurring();
        if (fired > 0) {
          // small log — visible in console for debug
          // eslint-disable-next-line no-console
          console.info(`[Ledger] ${fired} wiederkehrende Transaktion(en) gebucht.`);
        }
      } catch {
        /* ignore — load goes ahead regardless */
      }
      void refetchTx();
      void refetchCat();
      void refetchAcc();
      void refetchBud();
      void refetchInv();
    })();
  }, [userId, refetchTx, refetchCat, refetchAcc, refetchBud, refetchInv]);

  // ---------- Derived maps -------------------------------------------

  const categoriesById = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories],
  );
  const accountsById = useMemo(
    () => Object.fromEntries(accounts.map((a) => [a.id, a])),
    [accounts],
  );

  // ---------- Memoized slice values ----------------------------------

  const txValue = useMemo<TransactionsSlice>(
    () => ({
      transactions,
      loading: loadingTx,
      addTransaction,
      editTransaction,
      removeTransaction,
      refetch: refetchTx,
    }),
    [transactions, loadingTx, addTransaction, editTransaction, removeTransaction, refetchTx],
  );

  const catValue = useMemo<CategoriesSlice>(
    () => ({
      categories,
      categoriesById,
      loading: loadingCat,
      refetch: refetchCat,
    }),
    [categories, categoriesById, loadingCat, refetchCat],
  );

  const accValue = useMemo<AccountsSlice>(
    () => ({
      accounts,
      accountsById,
      loading: loadingAcc,
      refetch: refetchAcc,
    }),
    [accounts, accountsById, loadingAcc, refetchAcc],
  );

  const budValue = useMemo<BudgetsSlice>(
    () => ({
      budgets,
      loading: loadingBud,
      refetch: refetchBud,
    }),
    [budgets, loadingBud, refetchBud],
  );

  // For each investment, sum the value of its latest snapshot at-or-before
  // the given YYYY-MM month. Investments without any snapshot contribute 0.
  const totalInvestedAt = useCallback(
    (month: string): number => {
      // Group snapshots by investment_id, take latest ≤ month
      const latestPerInv = new Map<string, DbInvestmentSnapshot>();
      for (const s of snapshots) {
        if (s.month > month) continue;
        const existing = latestPerInv.get(s.investment_id);
        if (!existing || s.month > existing.month) {
          latestPerInv.set(s.investment_id, s);
        }
      }
      let sum = 0;
      latestPerInv.forEach((s) => {
        sum += Number(s.value);
      });
      return sum;
    },
    [snapshots],
  );

  const totalInvested = useMemo(() => {
    const d = new Date();
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return totalInvestedAt(month);
  }, [totalInvestedAt]);

  const invValue = useMemo<InvestmentsSlice>(
    () => ({
      investments,
      movements,
      snapshots,
      totalInvested,
      totalInvestedAt,
      loading: loadingInv,
      refetch: refetchInv,
      applyMovement,
      revertMovement,
    }),
    [
      investments,
      movements,
      snapshots,
      totalInvested,
      totalInvestedAt,
      loadingInv,
      refetchInv,
      applyMovement,
      revertMovement,
    ],
  );

  return (
    <TransactionsCtx.Provider value={txValue}>
      <CategoriesCtx.Provider value={catValue}>
        <AccountsCtx.Provider value={accValue}>
          <BudgetsCtx.Provider value={budValue}>
            <InvestmentsCtx.Provider value={invValue}>{children}</InvestmentsCtx.Provider>
          </BudgetsCtx.Provider>
        </AccountsCtx.Provider>
      </CategoriesCtx.Provider>
    </TransactionsCtx.Provider>
  );
}

// =====================================================================
// Selector hooks — components subscribe only to the slices they read.
// =====================================================================

export function useTransactions(): TransactionsSlice {
  const ctx = useContext(TransactionsCtx);
  if (!ctx) throw new Error('useTransactions must be used within <DataProvider>.');
  return ctx;
}

export function useCategories(): CategoriesSlice {
  const ctx = useContext(CategoriesCtx);
  if (!ctx) throw new Error('useCategories must be used within <DataProvider>.');
  return ctx;
}

export function useAccounts(): AccountsSlice {
  const ctx = useContext(AccountsCtx);
  if (!ctx) throw new Error('useAccounts must be used within <DataProvider>.');
  return ctx;
}

export function useBudgets(): BudgetsSlice {
  const ctx = useContext(BudgetsCtx);
  if (!ctx) throw new Error('useBudgets must be used within <DataProvider>.');
  return ctx;
}

export function useInvestments(): InvestmentsSlice {
  const ctx = useContext(InvestmentsCtx);
  if (!ctx) throw new Error('useInvestments must be used within <DataProvider>.');
  return ctx;
}
