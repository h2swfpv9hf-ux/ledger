import { useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { PageTransition } from '../components/PageTransition';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { useCategories, useTransactions } from '../context/DataContext';
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from '../lib/categories';
import { withAlpha } from '../utils/categoryDisplay';
import { formatCurrency } from '../utils/format';
import type { DbCategory } from '../lib/types';

const EMOJI_SUGGESTIONS = [
  '🍔', '☕', '🍕', '🥗', '🍎',
  '🚗', '🚌', '🚲', '✈️', '⛽',
  '🛍️', '👕', '👟', '💄', '🎁',
  '🎮', '🎬', '🎵', '🎉', '📚',
  '🏠', '💡', '📱', '💻', '🩺',
  '💼', '💰', '💸', '📈', '🏦',
  '🐶', '🐱', '🎨', '⚽', '✨',
];

const COLOR_SUGGESTIONS = [
  '#FAFAFA', '#D4D4D8', '#A1A1AA', '#86EFAC', '#FCD34D',
  '#FDE68A', '#FDBA74', '#F87171', '#C4B5FD', '#71717A',
];

export function Categories() {
  const { categories, refetch } = useCategories();
  const { transactions } = useTransactions();
  const [editing, setEditing] = useState<DbCategory | null>(null);
  const [creating, setCreating] = useState(false);

  // Compute spend per category in current month for richer list display.
  const spendByCategory = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const m = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== 'expense' || !t.category_id) continue;
      if (new Date(t.date) < start) continue;
      m.set(t.category_id, (m.get(t.category_id) ?? 0) + Number(t.amount));
    }
    return m;
  }, [transactions]);

  const handleSave = async (
    payload: { name: string; icon: string; color: string },
    id?: string,
  ) => {
    if (id) await updateCategory(id, payload);
    else await createCategory(payload);
    await refetch();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Kategorie wirklich löschen? Transaktionen werden nicht gelöscht.'))
      return;
    await deleteCategory(id);
    await refetch();
  };

  return (
    <PageTransition>
      <PageHeader
        eyebrow="Verwaltung"
        title="Kategorien"
        subtitle={`${categories.length} Kategorien`}
        action={
          <Button
            size="md"
            icon={<Plus className="h-4 w-4" strokeWidth={2.4} />}
            onClick={() => setCreating(true)}
          >
            Neu
          </Button>
        }
      />

      {categories.length === 0 ? (
        <Card>
          <p className="py-6 text-center text-sm text-white/45">
            Noch keine Kategorien. Erstelle deine erste.
          </p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {categories.map((c, i) => (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: i * 0.025 }}
            >
              <Card hover>
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-xl ring-1 ring-inset ring-white/[0.04]"
                    style={{ backgroundColor: withAlpha(c.color, 0.14) }}
                  >
                    <span style={{ fontSize: 22, lineHeight: 1 }}>
                      {c.icon}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">{c.name}</p>
                    <p className="truncate text-xs text-white/40 tabular">
                      {formatCurrency(spendByCategory.get(c.id) ?? 0)} diesen Monat
                    </p>
                  </div>
                  <button
                    onClick={() => setEditing(c)}
                    aria-label="Bearbeiten"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-white/55 hover:bg-white/[0.05] hover:text-white transition-colors"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(c.id)}
                    aria-label="Löschen"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-white/45 hover:bg-danger/15 hover:text-danger transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <CategoryEditor
        open={creating || editing !== null}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        initial={editing}
        onSave={async (payload) => {
          await handleSave(payload, editing?.id);
        }}
      />
    </PageTransition>
  );
}

// =====================================================================
// Editor Modal
// =====================================================================

interface EditorProps {
  open: boolean;
  onClose: () => void;
  initial: DbCategory | null;
  onSave: (payload: { name: string; icon: string; color: string }) => Promise<void>;
}

function CategoryEditor({ open, onClose, initial, onSave }: EditorProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? '✨');
  const [color, setColor] = useState(initial?.color ?? COLOR_SUGGESTIONS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset state when modal opens with new initial.
  useMemo(() => {
    if (!open) return;
    setName(initial?.name ?? '');
    setIcon(initial?.icon ?? '✨');
    setColor(initial?.color ?? COLOR_SUGGESTIONS[0]);
    setError(null);
  }, [open, initial]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Bitte einen Namen eingeben.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSave({ name: name.trim(), icon, color });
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
      title={initial ? 'Kategorie bearbeiten' : 'Neue Kategorie'}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Preview */}
        <div className="flex flex-col items-center gap-2 py-2">
          <motion.div
            key={`${icon}-${color}`}
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            className="flex h-16 w-16 items-center justify-center rounded-2xl ring-1 ring-inset ring-white/[0.06]"
            style={{ backgroundColor: withAlpha(color, 0.16) }}
          >
            <span style={{ fontSize: 32, lineHeight: 1 }}>{icon}</span>
          </motion.div>
          <p className="text-sm font-medium text-white">{name || 'Vorschau'}</p>
        </div>

        {/* Name */}
        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="z. B. Essen & Trinken"
            className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-accent/50 focus:bg-white/[0.04] transition-colors"
            required
          />
        </label>

        {/* Emoji */}
        <div className="flex flex-col gap-2">
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/40">Symbol</p>
          <div className="grid grid-cols-9 gap-1.5">
            {EMOJI_SUGGESTIONS.map((e) => {
              const active = e === icon;
              return (
                <button
                  key={e}
                  type="button"
                  onClick={() => setIcon(e)}
                  className={`flex h-9 items-center justify-center rounded-lg border text-lg transition-all ${
                    active
                      ? 'border-accent/40 bg-accent/15 scale-110'
                      : 'border-white/[0.05] bg-white/[0.02] hover:bg-white/[0.05]'
                  }`}
                >
                  {e}
                </button>
              );
            })}
          </div>
        </div>

        {/* Color */}
        <div className="flex flex-col gap-2">
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/40">Farbe</p>
          <div className="flex flex-wrap gap-2">
            {COLOR_SUGGESTIONS.map((c) => {
              const active = c === color;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-9 w-9 rounded-full transition-all ${
                    active ? 'scale-110 ring-2 ring-white/40 ring-offset-2 ring-offset-bg' : ''
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Farbe ${c}`}
                />
              );
            })}
          </div>
        </div>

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
