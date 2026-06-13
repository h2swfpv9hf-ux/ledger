import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { DbTransaction } from '../lib/types';

interface QuickAddContextValue {
  open: boolean;
  editing: DbTransaction | null;
  show: () => void;
  edit: (transaction: DbTransaction) => void;
  hide: () => void;
}

const QuickAddCtx = createContext<QuickAddContextValue | undefined>(undefined);

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DbTransaction | null>(null);

  const show = useCallback(() => {
    setEditing(null);
    setOpen(true);
  }, []);

  const edit = useCallback((transaction: DbTransaction) => {
    setEditing(transaction);
    setOpen(true);
  }, []);

  const hide = useCallback(() => {
    setOpen(false);
    setEditing(null);
  }, []);

  const value = useMemo(
    () => ({ open, editing, show, edit, hide }),
    [open, editing, show, edit, hide],
  );
  return <QuickAddCtx.Provider value={value}>{children}</QuickAddCtx.Provider>;
}

export function useQuickAdd(): QuickAddContextValue {
  const ctx = useContext(QuickAddCtx);
  if (!ctx) throw new Error('useQuickAdd must be used within <QuickAddProvider>.');
  return ctx;
}
