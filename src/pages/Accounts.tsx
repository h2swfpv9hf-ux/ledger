import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Plus,
  Trash2,
  Wallet,
  Banknote,
  PiggyBank,
  TrendingUp,
  CircleDashed,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { PageTransition } from '../components/PageTransition';
import { PageHeader } from '../components/PageHeader';
import { SectionTitle } from '../components/SectionTitle';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { useAccounts, useInvestments, useTransactions } from '../context/DataContext';
import { createAccount, deleteAccount, updateAccount } from '../lib/accounts';
import { formatCurrency } from '../utils/format';
import { computeLedgerLiquid, computeRealLiquid } from '../utils/ledgerLiquid';
import type { AccountType, DbAccount } from '../lib/types';

// 'investment' bewusst entfernt — Investments laufen über die eigene Seite mit Snapshots.
const TYPE_OPTIONS: { value: AccountType; label: string; icon: typeof Wallet; color: string }[] = [
  { value: 'bank',    label: 'Bankkonto', icon: Wallet,       color: '#FAFAFA' },
  { value: 'cash',    label: 'Bargeld',   icon: Banknote,     color: '#D4D4D8' },
  { value: 'savings', label: 'Sparkonto', icon: PiggyBank,    color: '#A1A1AA' },
  { value: 'other',   label: 'Sonstige',  icon: CircleDashed, color: '#71717A' },
];

const ALL_TYPE_META = new Map<AccountType, { label: string; icon: typeof Wallet; color: string }>([
  ['bank',       { label: 'Bankkonto',  icon: Wallet,       color: '#FAFAFA' }],
  ['cash',       { label: 'Bargeld',    icon: Banknote,     color: '#D4D4D8' }],
  ['savings',    { label: 'Sparkonto',  icon: PiggyBank,    color: '#A1A1AA' }],
  ['investment', { label: 'Investment', icon: TrendingUp,   color: '#A1A1AA' }],
  ['other',      { label: 'Sonstige',   icon: CircleDashed, color: '#71717A' }],
]);

const TYPE_BY_KEY = ALL_TYPE_META;

export function Accounts() {
  const { accounts, refetch } = useAccounts();
  const { transactions } = useTransactions();
  const { movements } = useInvestments();
  const [createOpen, setCreateOpen] = useState(false);

  const liquidAccounts = accounts.filter((a) => a.type !== 'investment');

  // Ledger Liquide — auto-computed from initial + cashflow + movements
  const ledgerLiquid = computeLedgerLiquid(accounts, transactions, movements);
  // Real Sum — sum of user-entered balance values across liquid accounts
  const realLiquid = computeRealLiquid(accounts);
  const hasInput = liquidAccounts.length > 0;
  const diff = realLiquid - ledgerLiquid;
  const matches = hasInput && Math.abs(diff) < 0.01;

  return (
    <PageTransition>
      <PageHeader
        eyebrow="Abgleich"
        title="Konten"
        action={
          <Button
            size="md"
            icon={<Plus className="h-4 w-4" strokeWidth={2.4} />}
            onClick={() => setCreateOpen(true)}
          >
            Konto
          </Button>
        }
      />

      {/* Reconciliation hero */}
      <Card>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">
              Liquide laut Ledger
            </p>
            <p className="mt-2 text-3xl font-semibold tabular text-gradient">
              {formatCurrency(ledgerLiquid)}
            </p>
            <p className="mt-1 text-xs text-white/40">
              Automatisch aus Anfangssaldo + allen Buchungen berechnet
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">
              Reale Summe deiner Konten
            </p>
            <p className="mt-2 text-3xl font-semibold tabular text-white">
              {formatCurrency(realLiquid)}
            </p>
            <p className="mt-1 text-xs text-white/40">
              Summe aus den realen Ständen unten
            </p>
          </div>
        </div>

        {hasInput ? (
          <div
            className={`mt-5 flex items-center justify-between rounded-xl border px-4 py-3 ${
              matches
                ? 'border-success/30 bg-success/10'
                : 'border-warning/30 bg-warning/10'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {matches ? (
                <CheckCircle2 className="h-4 w-4 text-success" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-warning" />
              )}
              <span
                className={`text-sm font-medium ${
                  matches ? 'text-success' : 'text-warning'
                }`}
              >
                {matches ? 'Stimmt überein' : 'Differenz'}
              </span>
            </div>
            <span
              className={`text-base font-semibold tabular ${
                matches ? 'text-success' : 'text-warning'
              }`}
            >
              {diff > 0 ? '+' : ''}
              {formatCurrency(diff)}
            </span>
          </div>
        ) : (
          <p className="mt-5 rounded-xl border border-white/[0.05] bg-white/[0.02] px-4 py-3 text-xs text-white/45">
            Leg ein Konto an, um deine reale Kontosumme einzutragen
          </p>
        )}
      </Card>

      {/* Per-account real balance entry */}
      <section className="flex flex-col gap-3">
        <SectionTitle title="Deine Konten" />
        {liquidAccounts.length === 0 ? (
          <Card>
            <p className="py-6 text-center text-sm text-white/45">
              Noch keine Konten — leg eines an.
            </p>
          </Card>
        ) : (
          <div className="flex flex-col gap-2">
            {liquidAccounts.map((a, i) => (
              <BalanceRow key={a.id} account={a} onRefetch={refetch} delay={i * 0.03} />
            ))}
          </div>
        )}
      </section>

      {accounts.some((a) => a.type === 'investment') ? (
        <section className="flex flex-col gap-3">
          <SectionTitle title="Investment-Konten" />
          <div className="flex flex-col gap-2">
            {accounts
              .filter((a) => a.type === 'investment')
              .map((a, i) => (
                <BalanceRow key={a.id} account={a} onRefetch={refetch} delay={i * 0.03} />
              ))}
          </div>
        </section>
      ) : null}

      <CreateAccountModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={refetch}
      />
    </PageTransition>
  );
}

function BalanceRow({
  account,
  onRefetch,
  delay,
}: {
  account: DbAccount;
  onRefetch: () => Promise<void> | void;
  delay: number;
}) {
  const meta = TYPE_BY_KEY.get(account.type) ?? TYPE_BY_KEY.get('other')!;
  const Icon = meta.icon;

  const [value, setValue] = useState(String(account.balance).replace('.', ','));
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setValue(String(account.balance).replace('.', ','));
    setStatus('idle');
  }, [account.balance]);

  const parsed = parseFloat(value.replace(',', '.'));
  const dirty = Number.isFinite(parsed) && Math.abs(parsed - Number(account.balance)) > 0.001;

  const handleSave = async () => {
    if (!Number.isFinite(parsed)) {
      setStatus('error');
      return;
    }
    setSaving(true);
    setStatus('idle');
    try {
      await updateAccount(account.id, { balance: parsed });
      await onRefetch();
      setStatus('saved');
      window.setTimeout(() => setStatus('idle'), 1200);
    } catch {
      setStatus('error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Konto wirklich löschen?')) return;
    setDeleting(true);
    try {
      await deleteAccount(account.id);
      await onRefetch();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay }}
    >
      <Card>
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-xl ring-1 ring-inset ring-white/[0.04]"
            style={{ backgroundColor: `${meta.color}1F` }}
          >
            <Icon className="h-[18px] w-[18px]" style={{ color: meta.color }} strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{account.name}</p>
            <p className="truncate text-xs text-white/45">{meta.label}</p>
          </div>
          <div
            className={`flex h-11 items-center gap-1.5 rounded-xl border bg-white/[0.02] px-3 transition-colors focus-within:border-accent/50 ${
              status === 'saved'
                ? 'border-success/40'
                : status === 'error'
                ? 'border-danger/40'
                : 'border-white/[0.06]'
            }`}
          >
            <span className="text-sm text-white/40">€</span>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^0-9.,-]/g, ''))}
              onBlur={() => dirty && void handleSave()}
              inputMode="decimal"
              className="w-28 bg-transparent text-right text-sm font-semibold tabular text-white outline-none"
            />
          </div>
          <Button
            size="sm"
            variant={dirty ? 'primary' : 'secondary'}
            onClick={handleSave}
            disabled={saving || !dirty}
          >
            {saving ? '…' : status === 'saved' ? '✓' : 'Speichern'}
          </Button>
          <button
            onClick={() => void handleDelete()}
            disabled={deleting}
            aria-label="Konto löschen"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white/40 hover:bg-danger/15 hover:text-danger transition-colors disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </Card>
    </motion.div>
  );
}

function CreateAccountModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => Promise<void> | void;
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [balance, setBalance] = useState('0,00');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setName('');
      setType('bank');
      setBalance('0,00');
      setError(null);
    }
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const bal = parseFloat(balance.replace(',', '.'));
    if (!name.trim()) {
      setError('Bitte einen Namen eingeben.');
      return;
    }
    if (!Number.isFinite(bal)) {
      setError('Bitte gültigen Kontostand eingeben.');
      return;
    }
    setSubmitting(true);
    try {
      await createAccount({ name: name.trim(), type, balance: bal });
      await onCreated();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Neues Konto">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="z. B. Girokonto"
            autoFocus
            className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-accent/50 focus:bg-white/[0.04] transition-colors"
            required
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">Typ</span>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as AccountType)}
            className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white outline-none focus:border-accent/50"
          >
            {TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value} style={{ background: '#18181B' }}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">
            Aktueller Kontostand (€)
          </span>
          <input
            value={balance}
            onChange={(e) => setBalance(e.target.value.replace(/[^0-9.,-]/g, ''))}
            inputMode="decimal"
            className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white outline-none focus:border-accent/50 focus:bg-white/[0.04] transition-colors"
            required
          />
        </label>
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
            {submitting ? 'Anlegen…' : 'Anlegen'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
