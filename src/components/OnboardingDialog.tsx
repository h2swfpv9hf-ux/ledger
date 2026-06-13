import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, ArrowRight, Wallet, Banknote, PiggyBank } from 'lucide-react';
import { Button } from './Button';
import { createAccount } from '../lib/accounts';
import { useAccounts } from '../context/DataContext';
import { formatCurrency } from '../utils/format';

interface OnboardingDialogProps {
  open: boolean;
  onDone: () => void;
}

interface Draft {
  label: string;
  type: 'bank' | 'cash' | 'savings';
  icon: typeof Wallet;
  color: string;
  value: string;
}

const DEFAULT_DRAFTS: Draft[] = [
  { label: 'Bankkonto', type: 'bank',    icon: Wallet,    color: '#FAFAFA', value: '' },
  { label: 'Bargeld',   type: 'cash',    icon: Banknote,  color: '#D4D4D8', value: '' },
  { label: 'Sparkonto', type: 'savings', icon: PiggyBank, color: '#A1A1AA', value: '' },
];

export function OnboardingDialog({ open, onDone }: OnboardingDialogProps) {
  const { refetch } = useAccounts();
  const [drafts, setDrafts] = useState<Draft[]>(DEFAULT_DRAFTS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const toCreate = drafts
        .map((d) => ({
          ...d,
          balance: parseFloat(d.value.replace(',', '.')),
        }))
        .filter((d) => Number.isFinite(d.balance) && d.balance !== 0);

      if (toCreate.length === 0) {
        // Allow skipping all but at least create a default bank with 0
        await createAccount({ name: 'Bankkonto', type: 'bank', balance: 0 });
      } else {
        for (const d of toCreate) {
          await createAccount({ name: d.label, type: d.type, balance: d.balance });
        }
      }
      await refetch();
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const total = drafts.reduce((s, d) => {
    const v = parseFloat(d.value.replace(',', '.'));
    return s + (Number.isFinite(v) ? v : 0);
  }, 0);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-md" />
          <motion.form
            onSubmit={handleSubmit}
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="glass relative z-10 w-full max-w-md p-7 sm:rounded-3xl rounded-t-3xl border-white/10 shadow-glow safe-bottom"
          >
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-accent">
              <Sparkles className="h-3 w-3" /> Erstes Setup
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-gradient">
              Lege deinen Startsaldo fest
            </h1>
            <p className="mt-1.5 text-sm text-white/55">
              Trag ein, wie viel du jetzt gerade auf jedem Konto hast. Du kannst Konten
              später jederzeit anpassen.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              {drafts.map((d, idx) => {
                const Icon = d.icon;
                return (
                  <div
                    key={d.label}
                    className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
                  >
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${d.color}1F` }}
                    >
                      <Icon className="h-[18px] w-[18px]" style={{ color: d.color }} strokeWidth={2} />
                    </div>
                    <span className="flex-1 text-sm font-medium text-white">{d.label}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm text-white/40">€</span>
                      <input
                        value={d.value}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((p, i) =>
                              i === idx
                                ? { ...p, value: e.target.value.replace(/[^0-9.,]/g, '') }
                                : p,
                            ),
                          )
                        }
                        inputMode="decimal"
                        placeholder="0,00"
                        className="w-24 bg-transparent text-right text-sm tabular text-white outline-none placeholder:text-white/25"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5 flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.14em] text-white/40">Summe</span>
              <span className="text-sm font-semibold tabular text-gradient">
                {formatCurrency(total)}
              </span>
            </div>

            {error ? (
              <p className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
                {error}
              </p>
            ) : null}

            <Button
              type="submit"
              size="lg"
              fullWidth
              className="mt-5"
              disabled={submitting}
              icon={!submitting ? <ArrowRight className="h-4 w-4" strokeWidth={2.4} /> : null}
            >
              {submitting ? 'Anlegen…' : 'Loslegen'}
            </Button>
            <p className="mt-3 text-center text-[11px] text-white/35">
              Du kannst Werte leer lassen — sie werden übersprungen.
            </p>
          </motion.form>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
