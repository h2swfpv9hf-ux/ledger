import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { PageTransition } from '../components/PageTransition';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { TransactionItem } from '../components/TransactionItem';
import { TransactionDetailSheet } from '../components/TransactionDetailSheet';
import { useCategories, useTransactions } from '../context/DataContext';
import { useQuickAdd } from '../context/QuickAddContext';
import { formatCurrency, relativeDayLabel } from '../utils/format';
import type { DbTransaction, TransactionType } from '../lib/types';

const RANGE_FILTERS = ['Monat', '3 Monate', 'Jahr', 'Alle'] as const;
type RangeFilter = (typeof RANGE_FILTERS)[number];

export function Transactions() {
  const { transactions, loading, removeTransaction } = useTransactions();
  const { categoriesById } = useCategories();
  const { edit: openEdit } = useQuickAdd();

  const [typeFilter, setTypeFilter] = useState<TransactionType>('expense');
  const [rangeFilter, setRangeFilter] = useState<RangeFilter>('Monat');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<DbTransaction | null>(null);

  const rangeStart = useMemo(() => {
    const now = new Date();
    if (rangeFilter === 'Monat') return new Date(now.getFullYear(), now.getMonth(), 1);
    if (rangeFilter === '3 Monate')
      return new Date(now.getFullYear(), now.getMonth() - 2, 1);
    if (rangeFilter === 'Jahr') return new Date(now.getFullYear(), 0, 1);
    return new Date(0);
  }, [rangeFilter]);

  const visible = useMemo(() => {
    let list = transactions.filter(
      (t) => new Date(t.date) >= rangeStart && t.type === typeFilter,
    );
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((t) => {
        const cat = t.category_id ? categoriesById[t.category_id]?.name : '';
        return (
          t.title.toLowerCase().includes(q) ||
          (cat ?? '').toLowerCase().includes(q)
        );
      });
    }
    return list;
  }, [transactions, rangeStart, typeFilter, search, categoriesById]);

  const total = useMemo(() => visible.reduce((s, t) => s + Number(t.amount), 0), [visible]);
  const avg = visible.length > 0 ? total / visible.length : 0;
  const grouped = useMemo(() => groupByDay(visible), [visible]);

  const isExpense = typeFilter === 'expense';

  const selectedCategory =
    selected?.category_id ? categoriesById[selected.category_id] ?? null : null;

  return (
    <PageTransition>
      <PageHeader
        eyebrow="Aktivität"
        title="Transaktionen"
        subtitle={`${visible.length} ${isExpense ? 'Ausgaben' : 'Einnahmen'} im Zeitraum`}
      />

      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-1">
        {(['expense', 'income'] as TransactionType[]).map((v) => {
          const active = v === typeFilter;
          const Icon = v === 'expense' ? ArrowDownRight : ArrowUpRight;
          return (
            <button
              key={v}
              onClick={() => setTypeFilter(v)}
              className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${
                active
                  ? 'bg-accent text-bg-deep shadow-glow-soft'
                  : 'text-white/55 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {v === 'expense' ? 'Ausgaben' : 'Einnahmen'}
            </button>
          );
        })}
      </div>

      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-white/40">
              {isExpense ? 'Ausgaben' : 'Einnahmen'} · {rangeFilter}
            </p>
            <p
              className={`mt-2 text-3xl font-semibold tabular ${
                isExpense ? 'text-gradient' : 'text-success'
              }`}
            >
              {isExpense ? '−' : '+'}
              {formatCurrency(total)}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:min-w-[260px]">
            <Mini label="Anzahl" value={`${visible.length}`} />
            <Mini label="Durchschnitt" value={formatCurrency(avg)} />
          </div>
        </div>
      </Card>

      <Card padded={false}>
        <div className="flex items-center gap-2 p-3">
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 h-11">
            <Search className="h-4 w-4 text-white/40" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Suche nach Titel oder Kategorie"
              className="h-full flex-1 bg-transparent text-sm text-white placeholder:text-white/30 outline-none"
            />
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto px-3 pb-3">
          {RANGE_FILTERS.map((f) => (
            <Chip key={f} active={f === rangeFilter} onClick={() => setRangeFilter(f)}>
              {f}
            </Chip>
          ))}
        </div>
      </Card>

      {loading && visible.length === 0 ? (
        <Card>
          <p className="py-6 text-center text-sm text-white/45">Wird geladen…</p>
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <p className="py-6 text-center text-sm text-white/45">
            Keine {isExpense ? 'Ausgaben' : 'Einnahmen'} im Zeitraum.
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          {grouped.map((group, gIdx) => (
            <motion.section
              key={group.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: Math.min(gIdx * 0.03, 0.18) }}
              className="flex flex-col gap-2"
            >
              <div className="flex items-center justify-between px-1">
                <p className="text-[11px] uppercase tracking-[0.16em] text-white/40">
                  {group.label}
                </p>
                <p className="text-[11px] tabular text-white/40">
                  {group.items.length} Einträge
                </p>
              </div>
              <Card padded={false}>
                <div className="flex flex-col p-3">
                  {group.items.map((t, i) => (
                    <TransactionItem
                      key={t.id}
                      transaction={t}
                      category={t.category_id ? categoriesById[t.category_id] : null}
                      delay={Math.min(i * 0.012, 0.12)}
                      onClick={() => setSelected(t)}
                    />
                  ))}
                </div>
              </Card>
            </motion.section>
          ))}
        </div>
      )}

      <TransactionDetailSheet
        transaction={selected}
        category={selectedCategory}
        onClose={() => setSelected(null)}
        onDelete={async () => {
          if (selected) await removeTransaction(selected.id);
        }}
        onEdit={() => {
          if (selected) {
            const t = selected;
            setSelected(null);
            openEdit(t);
          }
        }}
      />
    </PageTransition>
  );
}

function Chip({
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
      onClick={onClick}
      className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all duration-150 ${
        active
          ? 'border-accent/40 bg-accent/15 text-white shadow-glow-soft'
          : 'border-white/[0.06] bg-white/[0.02] text-white/55 hover:text-white hover:bg-white/[0.04]'
      }`}
    >
      {children}
    </button>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3">
      <p className="text-[10px] uppercase tracking-[0.14em] text-white/40">{label}</p>
      <p className="mt-1.5 text-sm font-medium tabular text-white">{value}</p>
    </div>
  );
}

function groupByDay(items: DbTransaction[]) {
  const map = new Map<string, DbTransaction[]>();
  for (const t of items) {
    const label = relativeDayLabel(t.date);
    const arr = map.get(label) ?? [];
    arr.push(t);
    map.set(label, arr);
  }
  return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
}
