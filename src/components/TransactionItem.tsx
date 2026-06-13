import { memo } from 'react';
import { motion } from 'framer-motion';
import type { DbCategory, DbTransaction } from '../lib/types';
import { colorFor, renderCategoryIcon, withAlpha } from '../utils/categoryDisplay';
import { formatCurrency, formatDate } from '../utils/format';

interface TransactionItemProps {
  transaction: DbTransaction;
  category?: DbCategory | null;
  delay?: number;
  onClick?: () => void;
}

function TransactionItemImpl({ transaction, category, delay = 0, onClick }: TransactionItemProps) {
  const color = colorFor(category);
  const isIncome = transaction.type === 'income';
  const sign = isIncome ? '+' : '−';
  const amountColor = isIncome ? 'text-success' : 'text-white';
  const subtitle = category?.name ?? 'Ohne Kategorie';

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay, ease: [0.22, 1, 0.36, 1] }}
      onClick={onClick}
      className={`group flex items-center gap-3.5 rounded-xl px-2 py-2.5 transition-colors duration-200 hover:bg-white/[0.03] ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ring-white/[0.04]"
        style={{ backgroundColor: withAlpha(color, 0.12) }}
      >
        {renderCategoryIcon(category, 18)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{transaction.title}</p>
        <p className="truncate text-xs text-white/40">
          {subtitle} · {formatDate(transaction.date)}
        </p>
      </div>
      <div className={`shrink-0 text-sm font-semibold tabular ${amountColor}`}>
        {sign}
        {formatCurrency(Math.abs(Number(transaction.amount)))}
      </div>
    </motion.div>
  );
}

export const TransactionItem = memo(TransactionItemImpl);
