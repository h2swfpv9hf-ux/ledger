import type { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { BottomNav } from './BottomNav';
import { FloatingAddButton } from '../components/FloatingAddButton';
import { QuickAddSheet } from '../components/QuickAddSheet';
import { useAccounts, useCategories, useTransactions } from '../context/DataContext';
import { useQuickAdd } from '../context/QuickAddContext';

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="relative min-h-screen">
      <Sidebar />

      <main className="relative z-10 lg:pl-[260px]">
        <div className="mx-auto w-full max-w-[1180px] px-5 pt-7 pb-36 sm:px-7 lg:px-10 lg:pt-10 lg:pb-14 safe-top">
          {children}
        </div>
      </main>

      <BottomNav />
      <FloatingAddButton />
      <GlobalQuickAdd />
    </div>
  );
}

function GlobalQuickAdd() {
  const { open, editing, hide } = useQuickAdd();
  const { categories } = useCategories();
  const { accounts } = useAccounts();
  const { transactions, addTransaction, editTransaction } = useTransactions();

  return (
    <QuickAddSheet
      open={open}
      onClose={hide}
      categories={categories}
      accounts={accounts}
      transactions={transactions}
      onAdd={addTransaction}
      editing={editing}
      onEdit={editTransaction}
    />
  );
}
