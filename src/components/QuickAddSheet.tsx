import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Check, X } from 'lucide-react';
import type {
  DbAccount,
  DbCategory,
  DbTransaction,
  TransactionInsert,
  TransactionType,
} from '../lib/types';
import { colorFor, renderCategoryIcon, withAlpha } from '../utils/categoryDisplay';
import { Button } from './Button';

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
  categories: DbCategory[];
  accounts: DbAccount[];
  transactions: DbTransaction[];
  onAdd: (input: TransactionInsert) => Promise<void>;
  /** Optional — when set, sheet acts as edit instead of create */
  editing?: DbTransaction | null;
  onEdit?: (id: string, input: TransactionInsert) => Promise<void>;
}

type DateChoice = 'today' | 'yesterday' | 'custom';

export function QuickAddSheet({
  open,
  onClose,
  categories,
  transactions,
  onAdd,
  editing,
  onEdit,
}: QuickAddSheetProps) {
  const isEdit = editing != null;
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [dateChoice, setDateChoice] = useState<DateChoice>('today');
  const [customDate, setCustomDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [error, setError] = useState<string | null>(null);

  const sortedCategories = useMemo(() => {
    const recency = new Map<string, number>();
    const cutoff = Date.now() - 30 * 86_400_000;
    for (const t of transactions) {
      if (!t.category_id) continue;
      if (new Date(t.date).getTime() < cutoff) continue;
      recency.set(t.category_id, (recency.get(t.category_id) ?? 0) + 1);
    }
    return [...categories].sort(
      (a, b) => (recency.get(b.id) ?? 0) - (recency.get(a.id) ?? 0),
    );
  }, [categories, transactions]);

  // Reset / hydrate on open
  useEffect(() => {
    if (!open) {
      setType('expense');
      setAmount('');
      setTitle('');
      setCategoryId('');
      setDateChoice('today');
      setCustomDate(new Date().toISOString().slice(0, 10));
      setError(null);
      return;
    }
    if (editing) {
      setType(editing.type);
      setAmount(String(editing.amount).replace('.', ','));
      setTitle(editing.title);
      setCategoryId(editing.category_id ?? '');
      setDateChoice('custom');
      setCustomDate(new Date(editing.date).toISOString().slice(0, 10));
    }
  }, [open, editing]);

  const amtNum = parseFloat(amount.replace(',', '.'));
  const amtValid = Number.isFinite(amtNum) && amtNum > 0;

  const resolvedDate = (): string => {
    if (dateChoice === 'today') return new Date().toISOString();
    if (dateChoice === 'yesterday') {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      return d.toISOString();
    }
    return new Date(customDate).toISOString();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!amtValid) {
      setError('Bitte einen Betrag eingeben.');
      return;
    }
    const cat = type === 'expense' ? categories.find((c) => c.id === categoryId) ?? null : null;
    const payload: TransactionInsert = {
      title:
        title.trim() ||
        (type === 'income' ? 'Einnahme' : cat?.name ?? 'Ausgabe'),
      amount: amtNum,
      type,
      category_id: type === 'expense' ? categoryId || null : null,
      account_id: null,
      date: resolvedDate(),
    };
    onClose();
    if (isEdit && editing && onEdit) {
      void onEdit(editing.id, payload).catch(() => {});
    } else {
      void onAdd(payload).catch(() => {});
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="absolute inset-0 bg-black/70 backdrop-blur-md"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.form
            onSubmit={handleSubmit}
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className="glass relative z-10 flex w-full max-w-md flex-col gap-5 p-6 sm:rounded-3xl rounded-t-3xl shadow-glow safe-bottom max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold tracking-tight text-white">
                {isEdit ? 'Bearbeiten' : 'Neue'} {type === 'income' ? 'Einnahme' : 'Ausgabe'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Schließen"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/60 hover:bg-white/[0.05] hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.06] bg-white/[0.02] p-1">
              {(['expense', 'income'] as TransactionType[]).map((v) => {
                const active = v === type;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setType(v)}
                    className={`h-11 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-accent-gradient text-bg-deep shadow-glow-soft'
                        : 'text-white/55 hover:text-white'
                    }`}
                  >
                    {v === 'expense' ? 'Ausgabe' : 'Einnahme'}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col items-center gap-1 py-2">
              <span className="text-[10px] uppercase tracking-[0.16em] text-white/35">Betrag</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-medium text-white/30">€</span>
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
                  inputMode="decimal"
                  autoFocus={!isEdit}
                  placeholder="0,00"
                  className="w-[220px] bg-transparent text-center text-5xl font-semibold tabular text-white outline-none placeholder:text-white/15"
                />
              </div>
            </div>

            {type === 'expense' && sortedCategories.length > 0 ? (
              <div className="flex flex-col gap-2">
                <span className="text-[10px] uppercase tracking-[0.16em] text-white/35">Kategorie</span>
                <div className="grid grid-cols-4 gap-2 max-h-[180px] overflow-y-auto pr-1">
                  {sortedCategories.map((c) => {
                    const active = c.id === categoryId;
                    const color = colorFor(c);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCategoryId(active ? '' : c.id)}
                        className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-all duration-150 ${
                          active
                            ? 'border-accent/40 bg-accent/8'
                            : 'border-white/[0.05] bg-white/[0.02] hover:bg-white/[0.04]'
                        }`}
                        style={
                          active
                            ? { boxShadow: `0 0 16px -6px ${withAlpha(color, 0.6)}` }
                            : undefined
                        }
                      >
                        <div
                          className="flex h-9 w-9 items-center justify-center rounded-lg"
                          style={{ backgroundColor: withAlpha(color, 0.14) }}
                        >
                          {renderCategoryIcon(c, 16)}
                        </div>
                        <span className="text-[10px] text-white/70 truncate max-w-full">
                          {c.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] uppercase tracking-[0.16em] text-white/35">
                Bezeichnung {type === 'income' ? '' : '(optional)'}
              </span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={type === 'income' ? 'z. B. Gehalt' : 'z. B. Wocheneinkauf'}
                className="h-12 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 text-sm font-medium text-white placeholder:text-white/25 outline-none focus:border-accent/50 focus:bg-white/[0.04] transition-colors"
                required={type === 'income'}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] uppercase tracking-[0.16em] text-white/35">Datum</span>
              <div className="flex flex-wrap gap-2">
                <DateChip active={dateChoice === 'today'} onClick={() => setDateChoice('today')}>
                  Heute
                </DateChip>
                <DateChip active={dateChoice === 'yesterday'} onClick={() => setDateChoice('yesterday')}>
                  Gestern
                </DateChip>
                <DateChip active={dateChoice === 'custom'} onClick={() => setDateChoice('custom')}>
                  <Calendar className="h-3.5 w-3.5" />
                </DateChip>
                {dateChoice === 'custom' ? (
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="h-9 rounded-full border border-white/[0.06] bg-white/[0.02] px-3 text-xs text-white outline-none focus:border-accent/50"
                    style={{ colorScheme: 'dark' }}
                  />
                ) : null}
              </div>
            </div>

            {error ? (
              <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
                {error}
              </p>
            ) : null}

            <Button
              type="submit"
              fullWidth
              size="lg"
              icon={<Check className="h-4 w-4" strokeWidth={2.4} />}
              disabled={!amtValid}
            >
              {isEdit ? 'Speichern' : 'Speichern'}
            </Button>
          </motion.form>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function DateChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-medium transition-all duration-150 ${
        active
          ? 'border-accent/40 bg-accent/15 text-white'
          : 'border-white/[0.06] bg-white/[0.02] text-white/55 hover:text-white hover:bg-white/[0.04]'
      }`}
    >
      {children}
    </button>
  );
}
