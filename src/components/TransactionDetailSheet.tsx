import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Trash2, Pencil } from 'lucide-react';
import type { DbCategory, DbTransaction } from '../lib/types';
import { colorFor, renderCategoryIcon, withAlpha } from '../utils/categoryDisplay';
import { formatCurrency, formatDateLong } from '../utils/format';
import { Button } from './Button';

interface Props {
  transaction: DbTransaction | null;
  category: DbCategory | null;
  onClose: () => void;
  onDelete: () => Promise<void> | void;
  onEdit?: () => void;
}

export function TransactionDetailSheet({
  transaction,
  category,
  onClose,
  onDelete,
  onEdit,
}: Props) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const open = transaction !== null;

  const close = () => {
    if (deleting) return;
    setConfirming(false);
    onClose();
  };

  const handleDelete = async () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setDeleting(true);
    try {
      await onDelete();
      close();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && transaction ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="glass relative z-10 w-full max-w-md p-6 sm:rounded-3xl rounded-t-3xl border-white/10 shadow-glow safe-bottom"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-xl"
                  style={{ backgroundColor: withAlpha(colorFor(category), 0.14) }}
                >
                  {renderCategoryIcon(category, 20)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-white">
                    {transaction.title}
                  </p>
                  <p className="truncate text-xs text-white/45">
                    {category?.name ?? 'Ohne Kategorie'}
                  </p>
                </div>
              </div>
              <button
                onClick={close}
                aria-label="Schließen"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/60 hover:bg-white/[0.05] hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p
              className={`mt-4 text-3xl font-semibold tabular ${
                transaction.type === 'income' ? 'text-success' : 'text-white'
              }`}
            >
              {transaction.type === 'income' ? '+' : '−'}
              {formatCurrency(Math.abs(Number(transaction.amount)))}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <Detail label="Datum" value={formatDateLong(transaction.date)} />
              <Detail label="Typ" value={transaction.type === 'income' ? 'Einnahme' : 'Ausgabe'} />
              <Detail label="Kategorie" value={category?.name ?? '—'} />
            </div>

            {confirming ? (
              <div className="mt-5 rounded-xl border border-danger/30 bg-danger/10 p-3">
                <p className="text-sm font-medium text-white">Transaktion wirklich löschen?</p>
                <p className="text-xs text-white/60">Dieser Vorgang kann nicht rückgängig gemacht werden.</p>
              </div>
            ) : null}

            <div className="mt-5 flex gap-2">
              {onEdit && !confirming ? (
                <Button
                  variant="secondary"
                  fullWidth
                  icon={<Pencil className="h-4 w-4" />}
                  onClick={onEdit}
                  disabled={deleting}
                >
                  Bearbeiten
                </Button>
              ) : null}
              <Button
                variant="danger"
                fullWidth
                icon={<Trash2 className="h-4 w-4" />}
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Löschen…' : confirming ? 'Ja, löschen' : 'Löschen'}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3">
      <p className="text-[10px] uppercase tracking-[0.14em] text-white/40">{label}</p>
      <p className="mt-1 truncate text-sm font-medium text-white">{value}</p>
    </div>
  );
}
