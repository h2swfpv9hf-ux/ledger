import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Plus,
  Trash2,
  Pencil,
  Repeat2,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Pause,
  Play,
} from 'lucide-react';
import { PageTransition } from '../components/PageTransition';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { useCategories } from '../context/DataContext';
import {
  createRecurring,
  deleteRecurring,
  fireDueRecurring,
  listRecurring,
  updateRecurring,
} from '../lib/recurring';
import { formatCurrency, formatDate } from '../utils/format';
import { colorFor, renderCategoryIcon, withAlpha } from '../utils/categoryDisplay';
import type {
  DbRecurringTransaction,
  RecurringInsert,
  TransactionType,
} from '../lib/types';

export function Recurring() {
  const { categories, categoriesById } = useCategories();
  const [list, setList] = useState<DbRecurringTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<DbRecurringTransaction | null | 'new'>(null);

  const refetch = async () => {
    setLoading(true);
    try {
      setList(await listRecurring());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refetch();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm('Wiederkehrende Buchung wirklich löschen?')) return;
    await deleteRecurring(id);
    await refetch();
  };

  const handleToggle = async (r: DbRecurringTransaction) => {
    await updateRecurring(r.id, { active: !r.active });
    await refetch();
  };

  const handleFireNow = async () => {
    const fired = await fireDueRecurring();
    if (fired === 0) {
      alert('Keine Buchungen sind heute fällig.');
    } else {
      alert(`${fired} Buchung(en) gebucht.`);
    }
    await refetch();
  };

  // Sort by day of month, active first
  const sorted = useMemo(
    () =>
      [...list].sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return a.day_of_month - b.day_of_month;
      }),
    [list],
  );

  return (
    <PageTransition>
      <PageHeader
        eyebrow="Automation"
        title="Wiederkehrend"
        action={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="md"
              icon={<Repeat2 className="h-4 w-4" strokeWidth={2.4} />}
              onClick={() => void handleFireNow()}
            >
              Fällige buchen
            </Button>
            <Button
              size="md"
              icon={<Plus className="h-4 w-4" strokeWidth={2.4} />}
              onClick={() => setEditing('new')}
            >
              Neu
            </Button>
          </div>
        }
      />

      {loading ? (
        <Card>
          <p className="py-6 text-center text-sm text-white/45">Lade…</p>
        </Card>
      ) : sorted.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <Repeat2 className="h-8 w-8 text-white/30" />
            <p className="text-sm text-white/55">Noch keine wiederkehrenden Buchungen.</p>
            <p className="text-xs text-white/40">
              Beispiele: Gehalt (Tag 1), Miete (Tag 1), Netflix (Tag 15)
            </p>
            <Button
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" strokeWidth={2.4} />}
              onClick={() => setEditing('new')}
              className="mt-2"
            >
              Erste anlegen
            </Button>
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          {sorted.map((r, i) => {
            const cat = r.category_id ? categoriesById[r.category_id] : null;
            const isIncome = r.type === 'income';
            return (
              <motion.div
                key={r.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: i * 0.025 }}
              >
                <Card>
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                        isIncome ? 'bg-success/12' : 'bg-white/[0.04]'
                      } ring-1 ring-inset ring-white/[0.04]`}
                    >
                      {isIncome ? (
                        <ArrowUpRight className="h-[18px] w-[18px] text-success" strokeWidth={2.2} />
                      ) : (
                        <ArrowDownRight className="h-[18px] w-[18px] text-white/70" strokeWidth={2.2} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-medium ${
                          r.active ? 'text-white' : 'text-white/50'
                        }`}
                      >
                        {r.title}
                      </p>
                      <p className="truncate text-xs text-white/45 inline-flex items-center gap-1.5">
                        <Calendar className="h-3 w-3" />
                        Jeden Tag {r.day_of_month}.
                        {cat ? (
                          <>
                            <span className="text-white/30">·</span>
                            <span
                              className="inline-flex items-center gap-1"
                              style={{ color: colorFor(cat) }}
                            >
                              {renderCategoryIcon(cat, 11)}
                              {cat.name}
                            </span>
                          </>
                        ) : null}
                        {r.last_fired_on ? (
                          <>
                            <span className="text-white/30">·</span>
                            Zuletzt: {formatDate(r.last_fired_on)}
                          </>
                        ) : null}
                      </p>
                    </div>
                    <span
                      className={`text-sm font-semibold tabular ${
                        isIncome ? 'text-success' : 'text-white'
                      } ${r.active ? '' : 'opacity-50'}`}
                    >
                      {isIncome ? '+' : '−'}
                      {formatCurrency(Number(r.amount))}
                    </span>
                    <button
                      onClick={() => void handleToggle(r)}
                      title={r.active ? 'Pausieren' : 'Aktivieren'}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-white/50 hover:bg-white/[0.05] hover:text-white transition-colors"
                    >
                      {r.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>
                    <button
                      onClick={() => setEditing(r)}
                      aria-label="Bearbeiten"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-white/55 hover:bg-white/[0.05] hover:text-white transition-colors"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => void handleDelete(r.id)}
                      aria-label="Löschen"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-white/40 hover:bg-danger/15 hover:text-danger transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      <RecurringEditor
        open={editing !== null}
        initial={editing === 'new' ? null : editing}
        categories={categories}
        onClose={() => setEditing(null)}
        onSaved={refetch}
      />
    </PageTransition>
  );
}

// =====================================================================
// Editor
// =====================================================================

function RecurringEditor({
  open,
  initial,
  categories,
  onClose,
  onSaved,
}: {
  open: boolean;
  initial: DbRecurringTransaction | null;
  categories: ReturnType<typeof useCategories>['categories'];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [categoryId, setCategoryId] = useState('');
  const [day, setDay] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setTitle(initial.title);
      setAmount(String(initial.amount).replace('.', ','));
      setType(initial.type);
      setCategoryId(initial.category_id ?? '');
      setDay(String(initial.day_of_month));
    } else {
      setTitle('');
      setAmount('');
      setType('expense');
      setCategoryId('');
      setDay('1');
    }
    setError(null);
  }, [open, initial]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount.replace(',', '.'));
    const dayN = parseInt(day, 10);
    if (!title.trim()) {
      setError('Bitte einen Titel eingeben.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Bitte gültigen Betrag eingeben.');
      return;
    }
    if (!Number.isInteger(dayN) || dayN < 1 || dayN > 31) {
      setError('Tag zwischen 1 und 31.');
      return;
    }
    setSubmitting(true);
    try {
      const payload: RecurringInsert = {
        title: title.trim(),
        amount: amt,
        type,
        category_id: type === 'expense' ? categoryId || null : null,
        day_of_month: dayN,
      };
      if (initial) {
        await updateRecurring(initial.id, payload);
      } else {
        await createRecurring(payload);
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Wiederkehrende Buchung' : 'Neue wiederkehrende Buchung'}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.06] bg-white/[0.02] p-1">
          {(['expense', 'income'] as TransactionType[]).map((v) => {
            const active = v === type;
            return (
              <button
                key={v}
                type="button"
                onClick={() => setType(v)}
                className={`h-10 rounded-lg text-[13px] font-medium transition-colors ${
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

        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">Titel</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={type === 'income' ? 'z. B. Gehalt' : 'z. B. Miete, Netflix'}
            autoFocus
            required
            className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-accent/50 focus:bg-white/[0.04] transition-colors"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">Betrag (€)</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
              inputMode="decimal"
              placeholder="0,00"
              required
              className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-accent/50 focus:bg-white/[0.04] transition-colors"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">Tag im Monat</span>
            <input
              value={day}
              onChange={(e) => setDay(e.target.value.replace(/[^0-9]/g, ''))}
              inputMode="numeric"
              placeholder="1–31"
              required
              className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-accent/50 focus:bg-white/[0.04] transition-colors"
            />
          </label>
        </div>

        {type === 'expense' ? (
          <label className="flex flex-col gap-1.5">
            <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">
              Kategorie <span className="text-white/30 normal-case tracking-normal">optional</span>
            </span>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white outline-none focus:border-accent/50"
            >
              <option value="" style={{ background: '#18181B' }}>
                Keine
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id} style={{ background: '#18181B' }}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {error ? (
          <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" type="button" onClick={onClose}>
            Abbrechen
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Speichern…' : 'Speichern'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
