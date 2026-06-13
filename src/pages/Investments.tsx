import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Plus,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  TrendingUp,
} from 'lucide-react';
import { PageTransition } from '../components/PageTransition';
import { PageHeader } from '../components/PageHeader';
import { SectionTitle } from '../components/SectionTitle';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { MonthPicker, currentMonthKey } from '../components/MonthPicker';
import { useAccounts, useInvestments } from '../context/DataContext';
import {
  createInvestment,
  deleteInvestment,
  upsertSnapshot,
} from '../lib/investments';
import { formatCurrency, formatDate } from '../utils/format';
import type {
  DbInvestment,
  DbInvestmentMovement,
  DbInvestmentSnapshot,
} from '../lib/types';

export function Investments() {
  const {
    investments,
    movements,
    snapshots,
    totalInvestedAt,
    applyMovement,
    revertMovement,
    refetch,
  } = useInvestments();
  const { accounts } = useAccounts();

  const [month, setMonth] = useState<string>(currentMonthKey());
  const [createOpen, setCreateOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);

  // Latest snapshot ≤ month per investment, indexed by investment_id
  const latestSnapshotByInvestment = useMemo(() => {
    const m = new Map<string, DbInvestmentSnapshot>();
    for (const s of snapshots) {
      if (s.month > month) continue;
      const cur = m.get(s.investment_id);
      if (!cur || s.month > cur.month) m.set(s.investment_id, s);
    }
    return m;
  }, [snapshots, month]);

  // Snapshot exactly for the selected month
  const exactSnapshotByInvestment = useMemo(() => {
    const m = new Map<string, DbInvestmentSnapshot>();
    for (const s of snapshots) {
      if (s.month === month) m.set(s.investment_id, s);
    }
    return m;
  }, [snapshots, month]);

  const totalForMonth = totalInvestedAt(month);

  // Cash movement total within this month
  const movementSumMonth = useMemo(() => {
    let sum = 0;
    for (const mv of movements) {
      const d = new Date(mv.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (key === month) sum += Number(mv.amount);
    }
    return sum;
  }, [movements, month]);

  // Per-position performance — MoM, YTD, all-time
  const positionPerformance = useMemo(() => {
    const prevMonthKey = (() => {
      const [y, m] = month.split('-').map(Number);
      const d = new Date(y, m - 2, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    })();
    // YTD baseline = end of previous year's December (= start of current year)
    const ytdBaselineKey = `${parseInt(month.slice(0, 4), 10) - 1}-12`;

    return investments
      .map((inv) => {
        const sorted = snapshots
          .filter((s) => s.investment_id === inv.id)
          .sort((a, b) => a.month.localeCompare(b.month));
        if (sorted.length === 0) return null;

        const currentSnap = sorted.filter((s) => s.month <= month).slice(-1)[0];
        if (!currentSnap) return null;
        const current = Number(currentSnap.value);

        const prevSnap = sorted.filter((s) => s.month <= prevMonthKey).slice(-1)[0];
        const yearStartSnap = sorted.filter((s) => s.month <= ytdBaselineKey).slice(-1)[0];
        const firstSnap = sorted[0];

        const mom = prevSnap ? current - Number(prevSnap.value) : null;
        const momPct =
          prevSnap && Number(prevSnap.value) > 0
            ? ((current - Number(prevSnap.value)) / Number(prevSnap.value)) * 100
            : null;
        const ytd = yearStartSnap ? current - Number(yearStartSnap.value) : null;
        const ytdPct =
          yearStartSnap && Number(yearStartSnap.value) > 0
            ? ((current - Number(yearStartSnap.value)) / Number(yearStartSnap.value)) * 100
            : null;
        const allTime = firstSnap ? current - Number(firstSnap.value) : 0;
        const allTimePct =
          firstSnap && Number(firstSnap.value) > 0
            ? ((current - Number(firstSnap.value)) / Number(firstSnap.value)) * 100
            : null;

        return {
          id: inv.id,
          name: inv.name,
          current,
          mom,
          momPct,
          ytd,
          ytdPct,
          allTime,
          allTimePct,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null)
      .sort((a, b) => b.current - a.current);
  }, [investments, snapshots, month]);

  return (
    <PageTransition>
      <PageHeader
        eyebrow="Portfolio"
        title="Investitionen"
        action={
          <div className="flex gap-2">
            <Button
              size="md"
              variant="secondary"
              icon={<ArrowLeftRight className="h-4 w-4" strokeWidth={2.4} />}
              onClick={() => setMoveOpen(true)}
              disabled={investments.length === 0}
            >
              Geldbewegung
            </Button>
            <Button
              size="md"
              icon={<Plus className="h-4 w-4" strokeWidth={2.4} />}
              onClick={() => setCreateOpen(true)}
            >
              Position
            </Button>
          </div>
        }
      />

      {/* Month picker */}
      <div className="flex items-center justify-between gap-3">
        <MonthPicker month={month} onChange={setMonth} />
        <span className="text-xs text-white/40">
          {month === currentMonthKey() ? 'Aktueller Monat' : 'Vergangener Monat'}
        </span>
      </div>

      {/* KPI strip */}
      <section className="grid gap-3.5 sm:grid-cols-3">
        <Card>
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/40">
            Investiert · {monthLabel(month)}
          </p>
          <p className="mt-2 text-2xl font-semibold tabular text-gradient">
            {formatCurrency(totalForMonth)}
          </p>
        </Card>
        <Card>
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/40">
            Geldbewegung diesen Monat
          </p>
          <p
            className={`mt-2 text-2xl font-semibold tabular ${
              movementSumMonth > 0
                ? 'text-warning'
                : movementSumMonth < 0
                ? 'text-success'
                : 'text-white'
            }`}
          >
            {movementSumMonth > 0 ? '−' : movementSumMonth < 0 ? '+' : ''}
            {formatCurrency(Math.abs(movementSumMonth))}
          </p>
          <p className="mt-1 text-xs text-white/40">
            {movementSumMonth > 0
              ? `${formatCurrency(movementSumMonth)} eingezahlt`
              : movementSumMonth < 0
              ? `${formatCurrency(Math.abs(movementSumMonth))} ausgezahlt`
              : 'Keine Bewegungen'}
          </p>
        </Card>
        <Card>
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/40">
            Positionen
          </p>
          <p className="mt-2 text-2xl font-semibold tabular text-white">
            {investments.length}
          </p>
        </Card>
      </section>

      {/* Performance per position */}
      {positionPerformance.length > 0 ? (
        <section className="flex flex-col gap-3">
          <SectionTitle title="Performance" />
          <Card padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.06] text-left">
                    <th className="px-3 py-2.5 eyebrow font-medium text-left">Position</th>
                    <th className="px-3 py-2.5 eyebrow font-medium text-right">Wert</th>
                    <th className="px-3 py-2.5 eyebrow font-medium text-right">MoM</th>
                    <th className="px-3 py-2.5 eyebrow font-medium text-right">YTD</th>
                    <th className="px-3 py-2.5 eyebrow font-medium text-right">Seit Start</th>
                  </tr>
                </thead>
                <tbody>
                  {positionPerformance.map((p, i) => (
                    <motion.tr
                      key={p.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.18, delay: i * 0.02 }}
                      className="border-b border-white/[0.04] last:border-b-0 hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="px-3 py-2.5">
                        <span className="font-medium text-white">{p.name}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular text-white font-medium">
                        {formatCurrency(p.current)}
                      </td>
                      <PerfCell delta={p.mom} pct={p.momPct} />
                      <PerfCell delta={p.ytd} pct={p.ytdPct} />
                      <PerfCell delta={p.allTime} pct={p.allTimePct} />
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <SectionTitle title={`Bestandsaufnahme · ${monthLabel(month)}`} />
        {investments.length === 0 ? (
          <Card>
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <TrendingUp className="h-8 w-8 text-white/30" />
              <p className="text-sm text-white/55">Noch keine Positionen.</p>
              <Button
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" strokeWidth={2.4} />}
                onClick={() => setCreateOpen(true)}
              >
                Erste Position anlegen
              </Button>
            </div>
          </Card>
        ) : (
          <Card padded={false}>
            <div className="flex flex-col p-3">
              {investments.map((inv, i) => (
                <SnapshotRow
                  key={inv.id}
                  investment={inv}
                  month={month}
                  exact={exactSnapshotByInvestment.get(inv.id)}
                  latest={latestSnapshotByInvestment.get(inv.id)}
                  delay={i * 0.03}
                  onSaved={refetch}
                  onDelete={async () => {
                    if (
                      !confirm(
                        `Position "${inv.name}" löschen? Alle Snapshots und Bewegungen werden ebenfalls entfernt.`,
                      )
                    )
                      return;
                    await deleteInvestment(inv.id);
                    await refetch();
                  }}
                />
              ))}
            </div>
          </Card>
        )}
      </section>

      {movements.length > 0 ? (
        <section className="flex flex-col gap-3">
          <SectionTitle title="Letzte Geldbewegungen" />
          <Card padded={false}>
            <div className="flex flex-col p-3">
              {movements.slice(0, 10).map((mv, i) => (
                <MovementRow
                  key={mv.id}
                  movement={mv}
                  investmentName={
                    investments.find((inv) => inv.id === mv.investment_id)?.name ??
                    'Unbekannt'
                  }
                  accountName={
                    mv.account_id
                      ? accounts.find((a) => a.id === mv.account_id)?.name ?? ''
                      : ''
                  }
                  onRevert={() => revertMovement(mv.id)}
                  delay={i * 0.02}
                />
              ))}
            </div>
          </Card>
        </section>
      ) : null}

      <CreatePositionModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={refetch}
      />

      <MovementModal
        open={moveOpen}
        investments={investments}
        accounts={accounts}
        onClose={() => setMoveOpen(false)}
        onApply={applyMovement}
      />
    </PageTransition>
  );
}

// =====================================================================
// Snapshot row — inline editable value per month
// =====================================================================

function SnapshotRow({
  investment,
  month,
  exact,
  latest,
  delay,
  onSaved,
  onDelete,
}: {
  investment: DbInvestment;
  month: string;
  exact: DbInvestmentSnapshot | undefined;
  latest: DbInvestmentSnapshot | undefined;
  delay: number;
  onSaved: () => Promise<void> | void;
  onDelete: () => Promise<void> | void;
}) {
  const initial = exact?.value ?? latest?.value ?? 0;
  const [value, setValue] = useState(String(initial).replace('.', ','));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<'idle' | 'saved' | 'error'>('idle');

  useEffect(() => {
    setValue(String(exact?.value ?? latest?.value ?? 0).replace('.', ','));
    setSaved('idle');
  }, [exact, latest, investment.id, month]);

  const parsed = parseFloat(value.replace(',', '.'));
  const dirty =
    Number.isFinite(parsed) && Math.abs(parsed - (exact?.value ?? -1)) > 0.001;

  const previous = latest && latest.month < month ? latest : undefined;
  const delta = previous && exact ? exact.value - previous.value : null;

  const handleSave = async () => {
    if (!Number.isFinite(parsed) || parsed < 0) {
      setSaved('error');
      return;
    }
    setSaving(true);
    setSaved('idle');
    try {
      await upsertSnapshot({
        investment_id: investment.id,
        month,
        value: parsed,
      });
      await onSaved();
      setSaved('saved');
      window.setTimeout(() => setSaved('idle'), 1200);
    } catch {
      setSaved('error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay }}
      className="group flex flex-wrap items-center gap-3 rounded-xl px-2 py-3 hover:bg-white/[0.03] transition-colors"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/10 ring-1 ring-inset ring-accent/15 text-sm font-semibold text-accent">
        {investment.name.slice(0, 2).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{investment.name}</p>
        <p className="truncate text-xs text-white/40">
          {previous ? (
            <>
              Vormonat: {formatCurrency(previous.value)}
              {delta != null ? (
                <span className={delta >= 0 ? ' text-success' : ' text-danger'}>
                  {' · '}
                  {delta >= 0 ? '+' : ''}
                  {formatCurrency(delta)}
                </span>
              ) : null}
            </>
          ) : exact ? (
            `Snapshot ${month}`
          ) : (
            'Noch kein Snapshot — Wert eintragen'
          )}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <div
          className={`flex h-10 items-center gap-1 rounded-xl border bg-white/[0.02] px-2.5 transition-colors ${
            saved === 'saved'
              ? 'border-success/40'
              : saved === 'error'
              ? 'border-danger/40'
              : 'border-white/[0.06] focus-within:border-accent/50'
          }`}
        >
          <span className="text-xs text-white/40">€</span>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^0-9.,]/g, ''))}
            inputMode="decimal"
            placeholder="0,00"
            className="w-24 bg-transparent text-right text-sm tabular text-white outline-none placeholder:text-white/25"
          />
        </div>
        <Button
          size="sm"
          variant={dirty ? 'primary' : 'secondary'}
          onClick={handleSave}
          disabled={saving || !dirty}
        >
          {saving ? '…' : saved === 'saved' ? '✓' : 'Speichern'}
        </Button>
        <button
          onClick={() => void onDelete()}
          aria-label="Position löschen"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-white/45 hover:bg-danger/15 hover:text-danger transition-colors"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  );
}

// =====================================================================
// Movement row (revertable)
// =====================================================================

function MovementRow({
  movement,
  investmentName,
  accountName,
  onRevert,
  delay,
}: {
  movement: DbInvestmentMovement;
  investmentName: string;
  accountName: string;
  onRevert: () => Promise<void> | void;
  delay: number;
}) {
  const buy = Number(movement.amount) > 0;
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay }}
      className="flex items-center gap-3.5 rounded-xl px-2 py-2.5 hover:bg-white/[0.03] transition-colors"
    >
      <div
        className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ring-inset ring-white/[0.04] ${
          buy ? 'bg-warning/10' : 'bg-success/10'
        }`}
      >
        {buy ? (
          <ArrowDownRight className="h-4 w-4 text-warning" strokeWidth={2.2} />
        ) : (
          <ArrowUpRight className="h-4 w-4 text-success" strokeWidth={2.2} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">
          {buy ? 'Einzahlung' : 'Auszahlung'} · {investmentName}
        </p>
        <p className="truncate text-xs text-white/40">
          {formatDate(movement.date)}
          {accountName ? ` · ${accountName}` : ''}
          {movement.note ? ` · ${movement.note}` : ''}
        </p>
      </div>
      <span
        className={`text-sm font-semibold tabular ${
          buy ? 'text-warning' : 'text-success'
        }`}
      >
        {buy ? '−' : '+'}
        {formatCurrency(Math.abs(Number(movement.amount)))}
      </span>
      <button
        onClick={() => void onRevert()}
        aria-label="Bewegung rückgängig"
        className="flex h-9 w-9 items-center justify-center rounded-lg text-white/40 hover:bg-danger/15 hover:text-danger transition-colors"
        title="Rückgängig"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </motion.div>
  );
}

// =====================================================================
// Create new position — only name
// =====================================================================

function CreatePositionModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => Promise<void> | void;
}) {
  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setName('');
      setValue('');
      setError(null);
    }
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Bitte einen Namen eingeben.');
      return;
    }
    const startValue = value.trim() === '' ? 0 : parseFloat(value.replace(',', '.'));
    if (!Number.isFinite(startValue) || startValue < 0) {
      setError('Bitte gültigen Startwert eingeben.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createInvestment({ name: name.trim() });
      // If a starting value was given, write a snapshot for the current month
      if (startValue > 0) {
        const d = new Date();
        const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        await upsertSnapshot({
          investment_id: created.id,
          month: monthKey,
          value: startValue,
        });
      }
      await onCreated();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Neue Position">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="z. B. MSCI World, Apple, BTC, Gold…"
            autoFocus
            className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-accent/50 focus:bg-white/[0.04] transition-colors"
            required
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">
            Aktueller Wert (€) <span className="text-white/35 normal-case tracking-normal">optional</span>
          </span>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^0-9.,]/g, ''))}
            inputMode="decimal"
            placeholder="0,00"
            className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-accent/50 focus:bg-white/[0.04] transition-colors"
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

// =====================================================================
// Cash movement — moves money between liquid and a position
// (does NOT auto-adjust the position value; user does that via snapshots)
// =====================================================================

function MovementModal({
  open,
  investments,
  onClose,
  onApply,
}: {
  open: boolean;
  investments: DbInvestment[];
  accounts: ReturnType<typeof useAccounts>['accounts'];
  onClose: () => void;
  onApply: ReturnType<typeof useInvestments>['applyMovement'];
}) {
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [investmentId, setInvestmentId] = useState(investments[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDirection('in');
    setInvestmentId(investments[0]?.id ?? '');
    setAmount('');
    setDate(new Date().toISOString().slice(0, 10));
    setError(null);
  }, [open, investments]);

  const isDeposit = direction === 'in';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount.replace(',', '.'));
    if (!investmentId) {
      setError('Bitte eine Position wählen.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Bitte gültigen Betrag eingeben.');
      return;
    }
    const signed = isDeposit ? amt : -amt;
    setSubmitting(true);
    try {
      await onApply({
        investment_id: investmentId,
        account_id: null,
        amount: signed,
        date: new Date(date).toISOString(),
        note: null,
      });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Geldbewegung">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Direction toggle — Einzahlung / Auszahlung */}
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.06] bg-white/[0.02] p-1">
          <button
            type="button"
            onClick={() => setDirection('in')}
            className={`h-11 rounded-lg text-sm font-medium transition-colors ${
              isDeposit
                ? 'bg-success/20 text-success border border-success/30'
                : 'text-white/55 hover:text-white'
            }`}
          >
            Einzahlung
          </button>
          <button
            type="button"
            onClick={() => setDirection('out')}
            className={`h-11 rounded-lg text-sm font-medium transition-colors ${
              !isDeposit
                ? 'bg-warning/20 text-warning border border-warning/30'
                : 'text-white/55 hover:text-white'
            }`}
          >
            Auszahlung
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">Position</span>
          <select
            value={investmentId}
            onChange={(e) => setInvestmentId(e.target.value)}
            className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white outline-none focus:border-accent/50"
            required
          >
            {investments.map((inv) => (
              <option key={inv.id} value={inv.id} style={{ background: '#11162A' }}>
                {inv.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-2">
          <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">Betrag</span>
          <div className="flex items-baseline gap-1.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 focus-within:border-accent/50 transition-colors">
            <span className="text-2xl font-medium text-white/40">€</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
              inputMode="decimal"
              placeholder="0,00"
              autoFocus
              required
              className="flex-1 bg-transparent text-right text-2xl font-semibold tabular text-white outline-none placeholder:text-white/20"
            />
          </div>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">Datum</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-11 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 text-sm text-white outline-none focus:border-accent/50"
            style={{ colorScheme: 'dark' }}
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
            {submitting ? 'Buchen…' : 'Buchen'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('de-AT', { month: 'long', year: 'numeric' }).format(
    new Date(y, m - 1, 1),
  );
}

function PerfCell({ delta, pct }: { delta: number | null; pct: number | null }) {
  if (delta == null) {
    return <td className="px-3 py-2.5 text-right tabular text-white/30">—</td>;
  }
  const positive = delta >= 0;
  const color = positive ? 'text-success' : 'text-danger';
  return (
    <td className={`px-3 py-2.5 text-right tabular ${color}`}>
      <div className="flex flex-col items-end leading-tight">
        <span className="font-medium">
          {positive ? '+' : ''}
          {formatCurrency(delta)}
        </span>
        {pct != null ? (
          <span className="text-[10px] opacity-80">
            {positive ? '+' : ''}
            {pct.toFixed(1)} %
          </span>
        ) : null}
      </div>
    </td>
  );
}
