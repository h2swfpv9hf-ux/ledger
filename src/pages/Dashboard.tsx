import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, TrendingUp, TrendingDown, Check } from 'lucide-react';
import { PageTransition } from '../components/PageTransition';
import { PageHeader } from '../components/PageHeader';
import { SectionTitle } from '../components/SectionTitle';
import { KPICard } from '../components/KPICard';
import { Card } from '../components/Card';
import { TransactionItem } from '../components/TransactionItem';
import { AllocationDonut } from '../components/AllocationDonut';
import { SyncStatusBadge } from '../components/SyncStatusBadge';
import { OnboardingDialog } from '../components/OnboardingDialog';
import { MonthPicker, currentMonthKey } from '../components/MonthPicker';
import { useAiGreeting } from '../hooks/useAiGreeting';
import {
  useAccounts,
  useBudgets,
  useCategories,
  useInvestments,
  useTransactions,
} from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatSignedPercent } from '../utils/format';
import {
  aggregateMonth,
  buildCategoryBreakdown,
  computeBudgetForecast,
} from '../utils/kpi';
import { computeLedgerLiquidAtMonth } from '../utils/ledgerLiquid';
import { colorFor, renderCategoryIcon, withAlpha } from '../utils/categoryDisplay';
import { createBudget, listBudgets, updateBudget, deleteBudget } from '../lib/budgets';
import type { KPI } from '../types';
import type { DbBudget } from '../lib/types';

export function Dashboard() {
  const { user } = useAuth();
  const { transactions, loading } = useTransactions();
  const { accounts } = useAccounts();
  const { categoriesById } = useCategories();
  const { refetch: refetchBudgets } = useBudgets();
  const { totalInvestedAt, movements } = useInvestments();

  const [month, setMonth] = useState<string>(currentMonthKey());
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const needsOnboarding = !loading && accounts.length === 0 && !onboardingDismissed;

  const [monthStart, monthEnd] = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return [new Date(y, m - 1, 1), new Date(y, m, 1)] as const;
  }, [month]);

  // Auto-computed Ledger liquid at the END of the selected month
  // = initial balances + all cashflow recorded up to that point.
  const liquidAtMonth = useMemo(
    () =>
      computeLedgerLiquidAtMonth(accounts, transactions, movements, nextMonthKey(month)),
    [accounts, transactions, movements, month],
  );

  const investedAtMonth = totalInvestedAt(month);
  const totalWealth = liquidAtMonth + investedAtMonth;

  // Month aggregates
  const cur = useMemo(() => aggregateMonth(transactions, monthStart, monthEnd), [transactions, monthStart, monthEnd]);
  const prev = useMemo(() => {
    const prevStart = new Date(monthStart);
    prevStart.setMonth(prevStart.getMonth() - 1);
    const prevEnd = new Date(monthStart);
    return aggregateMonth(transactions, prevStart, prevEnd);
  }, [transactions, monthStart]);

  const kpis = useMemo<KPI[]>(() => {
    const pct = (a: number, b: number) => (b === 0 ? (a === 0 ? 0 : 100) : ((a - b) / Math.abs(b)) * 100);
    const trendFor = (n: number): KPI['trend'] => (n > 0.01 ? 'up' : n < -0.01 ? 'down' : 'flat');
    const incomeChange = pct(cur.income, prev.income);
    const expenseChange = pct(cur.expense, prev.expense);
    const netChange = pct(cur.net, prev.net);
    const savingsChange = (cur.savingsRate - prev.savingsRate) * 100;
    const savingsValue = cur.income > 0 ? cur.savingsRate : NaN;
    return [
      { id: 'income',   label: 'Einnahmen',     value: cur.income,      change: incomeChange,  format: 'currency', trend: trendFor(incomeChange) },
      { id: 'expenses', label: 'Ausgaben',      value: cur.expense,     change: expenseChange, format: 'currency', trend: trendFor(-expenseChange) },
      { id: 'net',      label: 'Netto-Ergebnis', value: cur.net,        change: netChange,     format: 'currency', trend: trendFor(netChange) },
      { id: 'savings',  label: 'Sparquote',     value: savingsValue,    change: savingsChange, format: 'percent',  trend: trendFor(savingsChange) },
    ];
  }, [cur, prev]);

  // Category breakdown for that month
  const breakdown = useMemo(
    () => buildCategoryBreakdown(transactions, monthStart, monthEnd),
    [transactions, monthStart, monthEnd],
  );
  const breakdownTotal = breakdown.reduce((s, e) => s + e.amount, 0);

  // Recent transactions in that month
  const recent = useMemo(
    () =>
      transactions
        .filter((t) => {
          const d = new Date(t.date);
          return d >= monthStart && d < monthEnd;
        })
        .slice(0, 5),
    [transactions, monthStart, monthEnd],
  );

  const displayName = (user?.email ?? '').split('@')[0] || 'Du';
  const greeting = useAiGreeting(displayName);

  return (
    <PageTransition>
      <PageHeader
        eyebrow={`Wallet · ${monthLabel(month)}`}
        title={greeting}
        action={<SyncStatusBadge inline />}
      />

      <OnboardingDialog open={needsOnboarding} onDone={() => setOnboardingDismissed(true)} />

      {/* Month picker */}
      <div className="flex items-center justify-between gap-3">
        <MonthPicker month={month} onChange={setMonth} />
        <span className="text-xs text-white/40">
          {month === currentMonthKey()
            ? 'Aktueller Monat'
            : month < currentMonthKey()
            ? 'Vergangener Monat'
            : 'Zukunft'}
        </span>
      </div>

      {/* Hero — Liquide as primary */}
      <Card>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1 min-w-0">
            <p className="eyebrow">Liquides Vermögen · {monthLabel(month)}</p>
            <p className="mt-3 hero-num">{formatCurrency(liquidAtMonth)}</p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:min-w-[280px]">
            <Mini label="Investiert" value={formatCurrency(investedAtMonth)} />
            <Mini label="Gesamt" value={formatCurrency(totalWealth)} accent />
          </div>
        </div>
      </Card>

      {/* KPI grid */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-4">
        {kpis.map((kpi, i) => (
          <KPICard key={kpi.id} kpi={kpi} delay={i * 0.03} />
        ))}
      </section>

      {/* Budget Intelligence — inline editable */}
      <MonthlyBudgetCard
        month={month}
        spent={cur.expense}
        onSaved={refetchBudgets}
      />

      {/* Category Breakdown */}
      {breakdownTotal > 0 ? (
        <section className="flex flex-col gap-3">
          <SectionTitle
            title={`Ausgaben nach Kategorie · ${monthLabel(month)}`}
            action={<Link to="/statistics">Mehr</Link>}
          />
          <Card>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
              <div className="self-center relative">
                <AllocationDonut
                  data={breakdown.slice(0, 6).map((e) => {
                    const cat = e.categoryId ? categoriesById[e.categoryId] : null;
                    return {
                      label: cat?.name ?? 'Sonstige',
                      value: e.share,
                      color: colorFor(cat),
                    };
                  })}
                  size={170}
                />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[10px] uppercase tracking-[0.16em] text-white/40">
                    Gesamt
                  </span>
                  <span className="text-base font-semibold tabular text-gradient">
                    {formatCurrency(breakdownTotal, { compact: true })}
                  </span>
                </div>
              </div>
              <div className="flex-1 flex flex-col gap-1.5">
                {breakdown.slice(0, 6).map((e) => {
                  const cat = e.categoryId ? categoriesById[e.categoryId] : null;
                  return (
                    <div
                      key={e.categoryId ?? 'none'}
                      className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-white/[0.025] transition-colors"
                    >
                      <div
                        className="flex h-8 w-8 items-center justify-center rounded-lg"
                        style={{ backgroundColor: withAlpha(colorFor(cat), 0.12) }}
                      >
                        {renderCategoryIcon(cat, 14)}
                      </div>
                      <span className="flex-1 text-sm text-white truncate">
                        {cat?.name ?? 'Sonstige'}
                      </span>
                      <span className="text-sm font-medium tabular text-white">
                        {formatCurrency(e.amount)}
                      </span>
                      <span className="w-12 text-right text-xs tabular text-white/40">
                        {Math.round(e.share * 100)} %
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        </section>
      ) : null}

      {/* Recent transactions for this month */}
      <section className="flex flex-col gap-3">
        <SectionTitle
          title={`Letzte Transaktionen · ${monthLabel(month)}`}
          action={<Link to="/transactions">Alle</Link>}
        />
        <Card padded={false}>
          {recent.length === 0 ? (
            <p className="p-8 text-center text-sm text-white/45">
              Keine Transaktionen in {monthLabel(month)}.
            </p>
          ) : (
            <div className="flex flex-col p-3">
              {recent.map((t, i) => (
                <TransactionItem
                  key={t.id}
                  transaction={t}
                  category={t.category_id ? categoriesById[t.category_id] : null}
                  delay={i * 0.025}
                />
              ))}
            </div>
          )}
        </Card>
      </section>
    </PageTransition>
  );
}

// =====================================================================
// Monthly Budget Card — inline editable, embeds forecast
// =====================================================================

function MonthlyBudgetCard({
  month,
  spent,
  onSaved,
}: {
  month: string;
  spent: number;
  onSaved: () => Promise<void> | void;
}) {
  const [budget, setBudget] = useState<DbBudget | null>(null);
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');

  // Load total budget (category_id null) for this month
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const list = await listBudgets(month);
        if (cancelled) return;
        const total = list.find((b) => b.category_id === null) ?? null;
        setBudget(total);
        setValue(total ? String(total.monthly_limit).replace('.', ',') : '');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [month]);

  const parsed = parseFloat(value.replace(',', '.'));
  const limit = budget ? Number(budget.monthly_limit) : 0;
  const dirty = Number.isFinite(parsed) && parsed >= 0 && Math.abs(parsed - limit) > 0.001;

  const forecast = useMemo(() => computeBudgetForecast(limit, spent), [limit, spent]);

  const handleSave = async () => {
    if (!Number.isFinite(parsed) || parsed < 0) {
      setStatus('error');
      return;
    }
    setSaving(true);
    setStatus('idle');
    try {
      if (budget) {
        await updateBudget(budget.id, { monthly_limit: parsed });
      } else {
        await createBudget({ category_id: null, monthly_limit: parsed, month });
      }
      // refresh local + global
      const list = await listBudgets(month);
      const total = list.find((b) => b.category_id === null) ?? null;
      setBudget(total);
      setValue(total ? String(total.monthly_limit).replace('.', ',') : '');
      await onSaved();
      setStatus('saved');
      window.setTimeout(() => setStatus('idle'), 1200);
    } catch {
      setStatus('error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!budget) return;
    if (!confirm('Budget für diesen Monat entfernen?')) return;
    await deleteBudget(budget.id);
    const list = await listBudgets(month);
    const total = list.find((b) => b.category_id === null) ?? null;
    setBudget(total);
    setValue('');
    await onSaved();
  };

  const usedPct = limit > 0 ? Math.min(spent / limit, 1) : 0;
  const overForecast = (forecast.forecastOverPct ?? 0) > 0;
  const isPastMonth = month < currentMonthKey();
  const isFutureMonth = month > currentMonthKey();
  const overSpentPast = isPastMonth && spent > limit;

  return (
    <Card>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-white/40">
            Monatsbudget · {monthLabel(month)}
          </p>
          {limit > 0 ? (
            <p className="mt-2 text-2xl font-semibold tabular text-gradient">
              {formatCurrency(forecast.remaining)}{' '}
              <span className="text-sm font-normal text-white/40">übrig</span>
            </p>
          ) : (
            <p className="mt-2 text-sm text-white/55">Noch kein Budget — gleich eintragen.</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div
            className={`flex h-11 items-center gap-1.5 rounded-xl border bg-white/[0.02] px-3 transition-colors ${
              status === 'saved'
                ? 'border-success/40'
                : status === 'error'
                ? 'border-danger/40'
                : 'border-white/[0.06] focus-within:border-accent/50'
            }`}
          >
            <span className="text-sm text-white/40">€</span>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^0-9.,]/g, ''))}
              inputMode="decimal"
              placeholder="0,00"
              disabled={loading}
              className="w-28 bg-transparent text-right text-sm font-semibold tabular text-white outline-none placeholder:text-white/25"
            />
          </div>
          <button
            onClick={() => void handleSave()}
            disabled={saving || !dirty}
            className={`inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-all ${
              dirty
                ? 'bg-accent text-bg-deep shadow-glow-soft'
                : 'border border-white/[0.06] bg-white/[0.02] text-white/50'
            } disabled:opacity-60`}
          >
            {saving ? '…' : status === 'saved' ? <Check className="h-3.5 w-3.5" /> : 'Speichern'}
          </button>
        </div>
      </div>

      {limit > 0 ? (
        <>
          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${usedPct * 100}%` }}
              transition={{ duration: 0.6 }}
              className={`h-full rounded-full ${
                (isPastMonth && overSpentPast) ||
                (!isPastMonth && !isFutureMonth && overForecast)
                  ? 'bg-danger shadow-[0_0_14px_rgba(244,63,94,0.45)]'
                  : 'bg-accent shadow-glow-soft'
              }`}
            />
          </div>
          {/* Status line — different for past / current / future */}
          {isPastMonth ? (
            <p
              className={`mt-3 inline-flex items-center gap-1.5 text-xs ${
                overSpentPast ? 'text-danger' : 'text-success'
              }`}
            >
              {overSpentPast ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              {overSpentPast
                ? `Überschritten um ${formatCurrency(spent - limit)}.`
                : `${formatCurrency(limit - spent)} unter Budget geblieben.`}
            </p>
          ) : isFutureMonth ? (
            <p className="mt-3 text-xs text-white/40">
              Geplantes Budget · {formatCurrency(limit)}
            </p>
          ) : (
            <p
              className={`mt-3 inline-flex items-center gap-1.5 text-xs ${
                overForecast ? 'text-danger' : 'text-success'
              }`}
            >
              {overForecast ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              {forecast.forecastOverPct != null
                ? overForecast
                  ? `Prognose: ca. ${Math.round(forecast.forecastOverPct)} % über Budget.`
                  : `Prognose: ca. ${Math.abs(Math.round(forecast.forecastOverPct))} % unter Budget.`
                : 'Prognose verfügbar nach mehr Daten.'}
            </p>
          )}
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <Mini label="Ausgaben" value={formatCurrency(spent)} />
            {isPastMonth ? (
              <>
                <Mini
                  label="Limit"
                  value={formatCurrency(limit)}
                />
                <Mini
                  label="Verbleibend"
                  value={formatCurrency(Math.max(limit - spent, 0))}
                />
              </>
            ) : (
              <>
                <Mini label="Tagesbudget" value={formatCurrency(Math.max(forecast.perDayRemaining, 0))} />
                <Mini label="Resttage" value={`${forecast.daysLeft}`} />
              </>
            )}
          </div>
          <button
            onClick={() => void handleDelete()}
            className="mt-3 text-[11px] text-white/35 hover:text-danger transition-colors"
          >
            Budget für diesen Monat entfernen
          </button>
        </>
      ) : null}
    </Card>
  );
}

function Mini({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-3 transition-colors ${
        accent
          ? 'border-accent/30 bg-accent/[0.05]'
          : 'border-white/[0.06] bg-white/[0.018]'
      }`}
    >
      <p className="eyebrow">{label}</p>
      <p
        className={`mt-1.5 text-sm font-semibold tabular ${
          accent ? 'text-accent' : 'text-white'
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function nextMonthKey(key: string): string {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('de-AT', { month: 'long', year: 'numeric' }).format(
    new Date(y, m - 1, 1),
  );
}
