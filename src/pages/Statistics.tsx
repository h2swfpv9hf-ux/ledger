import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Download,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  Target,
  Wallet,
} from 'lucide-react';
import { PageTransition } from '../components/PageTransition';
import { PageHeader } from '../components/PageHeader';
import { SectionTitle } from '../components/SectionTitle';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { AllocationDonut } from '../components/AllocationDonut';
import { AiInsightsPanel } from '../components/AiInsightsPanel';
import { YearPicker } from '../components/MonthPicker';
import {
  useAccounts,
  useCategories,
  useInvestments,
  useTransactions,
} from '../context/DataContext';
import { colorFor, renderCategoryIcon, withAlpha } from '../utils/categoryDisplay';
import { formatCurrency, formatPercent } from '../utils/format';
import { aggregateMonth, buildCategoryBreakdown } from '../utils/kpi';
import { computeLedgerLiquidAtMonth } from '../utils/ledgerLiquid';
import { downloadCsv } from '../lib/dataExport';

type Range = 'monthly' | 'yearly' | 'all';

const CASH_TYPE_META: Record<string, { label: string; color: string }> = {
  bank:    { label: 'Bank',     color: '#FAFAFA' },
  cash:    { label: 'Bargeld',  color: '#D4D4D8' },
  savings: { label: 'Sparen',   color: '#A1A1AA' },
  other:   { label: 'Sonstige', color: '#71717A' },
};

interface MonthRow {
  key: string;
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  net: number;
  invested: number;
  liquid: number;
  total: number;
  totalDelta: number;
}

export function Statistics() {
  const { transactions } = useTransactions();
  const { accounts } = useAccounts();
  const { categoriesById } = useCategories();
  const { investments, snapshots, movements, totalInvestedAt } = useInvestments();

  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState<number>(currentYear);
  const [range, setRange] = useState<Range>('monthly');

  // Year months — single source of truth using auto-compute helper
  const yearMonths = useMemo<MonthRow[]>(() => {
    const out: MonthRow[] = [];

    // Seed prevTotal with the END of previous year's December so the
    // January delta is meaningful (Jan total − Dec-of-prev-year total).
    let prevTotal =
      computeLedgerLiquidAtMonth(accounts, transactions, movements, `${year - 1}-12`) +
      totalInvestedAt(`${year - 1}-12`);

    for (let i = 0; i < 12; i++) {
      const startMonth = new Date(year, i, 1);
      const endMonth = new Date(year, i + 1, 1);
      const monthKey = `${year}-${String(i + 1).padStart(2, '0')}`;
      const nextMonthKey = `${year}-${String(i + 2).padStart(2, '0')}`;

      const agg = aggregateMonth(transactions, startMonth, endMonth);
      const liquid = computeLedgerLiquidAtMonth(
        accounts,
        transactions,
        movements,
        i === 11 ? `${year + 1}-01` : nextMonthKey,
      );
      const invested = totalInvestedAt(monthKey);
      const total = liquid + invested;
      const totalDelta = total - prevTotal;

      out.push({
        key: monthKey,
        monthKey,
        label: new Intl.DateTimeFormat('de-AT', { month: 'short' }).format(startMonth),
        income: Math.round(agg.income),
        expense: Math.round(agg.expense),
        net: Math.round(agg.net),
        invested: Math.round(invested),
        liquid: Math.round(liquid),
        total: Math.round(total),
        totalDelta: Math.round(totalDelta),
      });
      prevTotal = total;
    }
    return out;
  }, [year, transactions, accounts, investments, snapshots, movements, totalInvestedAt]);

  // Year summary stats
  const yearSummary = useMemo(() => {
    const totalIncome = yearMonths.reduce((s, m) => s + m.income, 0);
    const totalExpense = yearMonths.reduce((s, m) => s + m.expense, 0);
    const totalNet = totalIncome - totalExpense;
    const monthsWithData = yearMonths.filter((m) => m.income > 0 || m.expense > 0).length;
    const avgIncome = monthsWithData > 0 ? totalIncome / monthsWithData : 0;
    const avgExpense = monthsWithData > 0 ? totalExpense / monthsWithData : 0;
    const savingsRate = totalIncome > 0 ? totalNet / totalIncome : 0;

    // Start of year = end of previous year's December
    const endOfYearTotal = yearMonths[11]?.total ?? 0;
    const liquidStart = computeLedgerLiquidAtMonth(
      accounts,
      transactions,
      movements,
      `${year - 1}-12`,
    );
    const investedStart = totalInvestedAt(`${year - 1}-12`);
    const startOfYearTotal = liquidStart + investedStart;
    const wealthGrowth = endOfYearTotal - startOfYearTotal;

    return {
      totalIncome,
      totalExpense,
      totalNet,
      avgIncome,
      avgExpense,
      savingsRate,
      wealthGrowth,
      monthsWithData,
    };
  }, [yearMonths, year, accounts, transactions, movements, totalInvestedAt]);

  // Previous-year summary (same shape) for YoY comparison
  const prevYearSummary = useMemo(() => {
    const prevYear = year - 1;
    let totalIncome = 0;
    let totalExpense = 0;
    for (let i = 0; i < 12; i++) {
      const start = new Date(prevYear, i, 1);
      const end = new Date(prevYear, i + 1, 1);
      const agg = aggregateMonth(transactions, start, end);
      totalIncome += agg.income;
      totalExpense += agg.expense;
    }
    return { totalIncome, totalExpense, totalNet: totalIncome - totalExpense };
  }, [transactions, year]);

  const yoyHas = prevYearSummary.totalIncome > 0 || prevYearSummary.totalExpense > 0;
  const yoyDelta = (cur: number, prev: number) => {
    if (prev === 0) return null;
    return ((cur - prev) / Math.abs(prev)) * 100;
  };

  // Highlights — best/worst month etc.
  const highlights = useMemo(() => {
    const populated = yearMonths.filter((m) => m.income > 0 || m.expense > 0);
    if (populated.length === 0) return null;

    const bestNet = [...populated].sort((a, b) => b.net - a.net)[0];
    const worstNet = [...populated].sort((a, b) => a.net - b.net)[0];
    const biggestIncome = [...populated].sort((a, b) => b.income - a.income)[0];
    const biggestExpense = [...populated].sort((a, b) => b.expense - a.expense)[0];
    return { bestNet, worstNet, biggestIncome, biggestExpense };
  }, [yearMonths]);

  // Asset Allocation (current totals)
  const allocation = useMemo(() => {
    const entries: { label: string; value: number; color: string; amount: number }[] = [];
    let total = 0;

    const palette = ['#FAFAFA', '#D4D4D8', '#A1A1AA', '#86EFAC', '#C4B5FD', '#FCD34D'];
    investments.forEach((inv, idx) => {
      const latest = snapshots
        .filter((s) => s.investment_id === inv.id)
        .sort((a, b) => b.month.localeCompare(a.month))[0];
      const v = latest ? Number(latest.value) : 0;
      if (v <= 0) return;
      total += v;
      entries.push({
        label: inv.name,
        value: 0,
        color: palette[idx % palette.length],
        amount: v,
      });
    });

    const cashByType = new Map<string, number>();
    for (const a of accounts) {
      if (a.type === 'investment') continue;
      const t = ['bank', 'cash', 'savings'].includes(a.type) ? a.type : 'other';
      cashByType.set(t, (cashByType.get(t) ?? 0) + Number(a.balance));
      total += Number(a.balance);
    }
    cashByType.forEach((amount, t) => {
      if (amount <= 0) return;
      const meta = CASH_TYPE_META[t];
      entries.push({ label: meta.label, color: meta.color, value: 0, amount });
    });

    if (total > 0) entries.forEach((e) => (e.value = e.amount / total));
    return { entries, total };
  }, [investments, snapshots, accounts]);

  // Expense breakdown — range
  const breakdown = useMemo(() => {
    const now = new Date();
    let start: Date;
    if (range === 'monthly') start = new Date(now.getFullYear(), now.getMonth(), 1);
    else if (range === 'yearly') start = new Date(now.getFullYear(), 0, 1);
    else start = new Date(0);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return buildCategoryBreakdown(transactions, start, end);
  }, [transactions, range]);
  const breakdownTotal = breakdown.reduce((s, e) => s + e.amount, 0);

  // Average per category over last 3 months
  const avgPerCategory = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    const m = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== 'expense' || !t.category_id) continue;
      if (new Date(t.date) < start) continue;
      m.set(t.category_id, (m.get(t.category_id) ?? 0) + Number(t.amount));
    }
    const arr: { categoryId: string; avg: number }[] = [];
    m.forEach((sum, id) => arr.push({ categoryId: id, avg: sum / 3 }));
    return arr.sort((a, b) => b.avg - a.avg);
  }, [transactions]);

  const handleExportCsv = () => {
    const header = [
      'Monat',
      'Liquide',
      'Investiert',
      'Gesamt',
      'Einnahmen',
      'Ausgaben',
      'Netto',
      'Veränderung',
    ].join(';');
    const rows = yearMonths.map((m) =>
      [
        m.label,
        m.liquid.toFixed(2).replace('.', ','),
        m.invested.toFixed(2).replace('.', ','),
        m.total.toFixed(2).replace('.', ','),
        m.income.toFixed(2).replace('.', ','),
        m.expense.toFixed(2).replace('.', ','),
        m.net.toFixed(2).replace('.', ','),
        m.totalDelta.toFixed(2).replace('.', ','),
      ].join(';'),
    );
    downloadCsv(`ledger-${year}.csv`, [header, ...rows].join('\n'));
  };

  return (
    <PageTransition>
      <PageHeader eyebrow="Analyse" title="Statistiken" />

      {/* Year picker */}
      <div className="flex items-center justify-between gap-3">
        <YearPicker year={year} onChange={setYear} max={currentYear + 1} />
        <span className="text-xs text-white/40">
          {year === currentYear ? 'Aktuelles Jahr' : 'Vergleichsjahr'}
        </span>
      </div>

      {/* Year Summary Strip */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <SummaryStat
          label="Einnahmen"
          value={formatCurrency(yearSummary.totalIncome)}
          sub={`Ø ${formatCurrency(yearSummary.avgIncome)} / Monat`}
          yoy={yoyHas ? yoyDelta(yearSummary.totalIncome, prevYearSummary.totalIncome) : null}
          yoyYear={year - 1}
          yoyHigherIsBetter
          tone="success"
          icon={ArrowUpRight}
        />
        <SummaryStat
          label="Ausgaben"
          value={formatCurrency(yearSummary.totalExpense)}
          sub={`Ø ${formatCurrency(yearSummary.avgExpense)} / Monat`}
          yoy={yoyHas ? yoyDelta(yearSummary.totalExpense, prevYearSummary.totalExpense) : null}
          yoyYear={year - 1}
          tone="muted"
          icon={ArrowDownRight}
        />
        <SummaryStat
          label="Netto"
          value={formatCurrency(yearSummary.totalNet)}
          sub={`Sparquote ${formatPercent(yearSummary.savingsRate)}`}
          yoy={yoyHas ? yoyDelta(yearSummary.totalNet, prevYearSummary.totalNet) : null}
          yoyYear={year - 1}
          yoyHigherIsBetter
          tone={yearSummary.totalNet >= 0 ? 'success' : 'danger'}
          icon={Target}
        />
        <SummaryStat
          label="Vermögens-Veränderung"
          value={`${yearSummary.wealthGrowth >= 0 ? '+' : ''}${formatCurrency(yearSummary.wealthGrowth)}`}
          sub={`Jan → Dez ${year}`}
          tone={yearSummary.wealthGrowth >= 0 ? 'success' : 'danger'}
          icon={Wallet}
        />
      </section>

      {/* Highlights */}
      {highlights ? (
        <section className="flex flex-col gap-3">
          <SectionTitle title="Highlights" />
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <HighlightCard
              label="Bester Monat"
              metric={highlights.bestNet.label}
              value={formatCurrency(highlights.bestNet.net)}
              tone="success"
              icon={TrendingUp}
            />
            <HighlightCard
              label="Schwächster Monat"
              metric={highlights.worstNet.label}
              value={formatCurrency(highlights.worstNet.net)}
              tone={highlights.worstNet.net >= 0 ? 'muted' : 'danger'}
              icon={TrendingDown}
            />
            <HighlightCard
              label="Höchste Einnahme"
              metric={highlights.biggestIncome.label}
              value={formatCurrency(highlights.biggestIncome.income)}
              tone="success"
              icon={ArrowUpRight}
            />
            <HighlightCard
              label="Höchste Ausgaben"
              metric={highlights.biggestExpense.label}
              value={formatCurrency(highlights.biggestExpense.expense)}
              tone="muted"
              icon={ArrowDownRight}
            />
          </div>
        </section>
      ) : null}

      {/* AI Insights — directly above Vermögensentwicklung */}
      <AiInsightsPanel />

      {/* Wealth chart — smooth area, monochrome */}
      <section className="flex flex-col gap-3">
        <SectionTitle title={`Vermögensentwicklung · ${year}`} />
        <Card padded={false}>
          <div className="px-2 pt-6 pb-2" style={{ height: 280 }}>
            <ResponsiveContainer>
              <AreaChart data={yearMonths} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="liquidGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FAFAFA" stopOpacity={0.55} />
                    <stop offset="100%" stopColor="#FAFAFA" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="investedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A1A1AA" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#A1A1AA" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="2 4"
                  stroke="rgba(255,255,255,0.05)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  stroke="rgba(255,255,255,0.45)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  dy={4}
                />
                <YAxis
                  stroke="rgba(255,255,255,0.35)"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(v: number) =>
                    Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : `${Math.round(v)}`
                  }
                />
                <Tooltip
                  cursor={{ stroke: 'rgba(255,255,255,0.2)', strokeWidth: 1 }}
                  contentStyle={{
                    background: 'rgba(10,10,11,0.98)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 10,
                    fontSize: 12,
                    padding: '8px 12px',
                  }}
                  formatter={(v: number, name: string) => [formatCurrency(v), name]}
                  labelStyle={{ color: 'rgba(255,255,255,0.7)', fontWeight: 500 }}
                  itemStyle={{ color: 'rgba(255,255,255,0.9)' }}
                />
                <Area
                  type="monotone"
                  dataKey="liquid"
                  stackId="w"
                  stroke="#FAFAFA"
                  strokeWidth={2}
                  fill="url(#liquidGrad)"
                  name="Liquide"
                  animationDuration={700}
                  animationEasing="ease-out"
                />
                <Area
                  type="monotone"
                  dataKey="invested"
                  stackId="w"
                  stroke="#A1A1AA"
                  strokeWidth={1.5}
                  fill="url(#investedGrad)"
                  name="Investiert"
                  animationDuration={900}
                  animationEasing="ease-out"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center gap-4 px-6 pb-4 text-xs text-white/60">
            <Legend color="#FAFAFA" label="Liquide" />
            <Legend color="#A1A1AA" label="Investiert" />
          </div>
        </Card>
      </section>

      {/* Vermögensanalyse Table */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 px-1">
          <h2 className="text-sm font-semibold tracking-tight text-white/90">
            Vermögensanalyse · {year}
          </h2>
          <Button
            size="sm"
            variant="secondary"
            icon={<Download className="h-3.5 w-3.5" />}
            onClick={handleExportCsv}
          >
            CSV
          </Button>
        </div>
        {/* Desktop / wide: full 8-column table */}
        <Card padded={false} className="hidden lg:block">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.06] text-left">
                  <Th>Monat</Th>
                  <Th align="right">Liquide</Th>
                  <Th align="right">Investiert</Th>
                  <Th align="right">Gesamt</Th>
                  <Th align="right">Einnahmen</Th>
                  <Th align="right">Ausgaben</Th>
                  <Th align="right">Netto</Th>
                  <Th align="right">Veränderung</Th>
                </tr>
              </thead>
              <tbody>
                {yearMonths.map((m, i) => (
                  <motion.tr
                    key={m.key}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.22, delay: i * 0.015 }}
                    className="border-b border-white/[0.04] last:border-b-0 hover:bg-white/[0.025] transition-colors"
                  >
                    <Td>
                      <span className="capitalize font-medium text-white">{m.label}</span>
                    </Td>
                    <Td align="right" mono>
                      {formatCurrency(m.liquid)}
                    </Td>
                    <Td align="right" mono>
                      <span className="text-white/65">{formatCurrency(m.invested)}</span>
                    </Td>
                    <Td align="right" mono>
                      <span className="font-semibold text-white">{formatCurrency(m.total)}</span>
                    </Td>
                    <Td align="right" mono>
                      <span className="text-success">{formatCurrency(m.income)}</span>
                    </Td>
                    <Td align="right" mono>
                      {formatCurrency(m.expense)}
                    </Td>
                    <Td align="right" mono>
                      <span className={m.net >= 0 ? 'text-success font-medium' : 'text-danger font-medium'}>
                        {m.net > 0 ? '+' : ''}
                        {formatCurrency(m.net)}
                      </span>
                    </Td>
                    <Td align="right" mono>
                      <span
                        className={
                          Math.abs(m.totalDelta) < 0.01
                            ? 'text-white/35'
                            : m.totalDelta >= 0
                            ? 'text-success'
                            : 'text-danger'
                        }
                      >
                        {Math.abs(m.totalDelta) < 0.01
                          ? '—'
                          : `${m.totalDelta >= 0 ? '+' : ''}${formatCurrency(m.totalDelta)}`}
                      </span>
                    </Td>
                  </motion.tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-white/[0.08] bg-white/[0.02]">
                  <Td>
                    <span className="eyebrow">Σ Jahr</span>
                  </Td>
                  <Td align="right">—</Td>
                  <Td align="right">—</Td>
                  <Td align="right">—</Td>
                  <Td align="right" mono>
                    <span className="text-success font-semibold">{formatCurrency(yearSummary.totalIncome)}</span>
                  </Td>
                  <Td align="right" mono>
                    <span className="font-semibold">{formatCurrency(yearSummary.totalExpense)}</span>
                  </Td>
                  <Td align="right" mono>
                    <span className={`font-semibold ${yearSummary.totalNet >= 0 ? 'text-success' : 'text-danger'}`}>
                      {yearSummary.totalNet > 0 ? '+' : ''}
                      {formatCurrency(yearSummary.totalNet)}
                    </span>
                  </Td>
                  <Td align="right" mono>
                    <span className={`font-semibold ${yearSummary.wealthGrowth >= 0 ? 'text-success' : 'text-danger'}`}>
                      {yearSummary.wealthGrowth >= 0 ? '+' : ''}
                      {formatCurrency(yearSummary.wealthGrowth)}
                    </span>
                  </Td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>

        {/* Mobile / narrow: card stack per month */}
        <div className="flex flex-col gap-2 lg:hidden">
          {yearMonths.map((m, i) => (
            <motion.div
              key={m.key}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: i * 0.015 }}
            >
              <Card padded={false}>
                <div className="flex items-baseline justify-between p-3.5 hairline-b">
                  <span className="text-sm font-semibold capitalize text-white">
                    {m.label}
                  </span>
                  <div className="flex flex-col items-end">
                    <span className="text-base font-semibold tabular text-white">
                      {formatCurrency(m.total)}
                    </span>
                    {Math.abs(m.totalDelta) >= 0.01 ? (
                      <span
                        className={`text-[10px] tabular ${
                          m.totalDelta >= 0 ? 'text-success' : 'text-danger'
                        }`}
                      >
                        {m.totalDelta >= 0 ? '+' : ''}
                        {formatCurrency(m.totalDelta)}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-2 p-3.5">
                  <MobileRow label="Liquide" value={formatCurrency(m.liquid)} />
                  <MobileRow
                    label="Investiert"
                    value={formatCurrency(m.invested)}
                    valueClass="text-white/65"
                  />
                  <MobileRow
                    label="Einnahmen"
                    value={formatCurrency(m.income)}
                    valueClass="text-success"
                  />
                  <MobileRow label="Ausgaben" value={formatCurrency(m.expense)} />
                  <MobileRow
                    label="Netto"
                    value={`${m.net > 0 ? '+' : ''}${formatCurrency(m.net)}`}
                    valueClass={m.net >= 0 ? 'text-success font-medium' : 'text-danger font-medium'}
                    span={2}
                  />
                </div>
              </Card>
            </motion.div>
          ))}

          {/* Year total */}
          <Card padded={false} className="border-white/[0.10]">
            <div className="flex items-center justify-between p-3.5 hairline-b">
              <span className="eyebrow">Σ Jahr</span>
              <span
                className={`text-base font-semibold tabular ${
                  yearSummary.wealthGrowth >= 0 ? 'text-success' : 'text-danger'
                }`}
              >
                {yearSummary.wealthGrowth >= 0 ? '+' : ''}
                {formatCurrency(yearSummary.wealthGrowth)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 p-3.5">
              <MobileRow
                label="Einnahmen"
                value={formatCurrency(yearSummary.totalIncome)}
                valueClass="text-success font-semibold"
              />
              <MobileRow
                label="Ausgaben"
                value={formatCurrency(yearSummary.totalExpense)}
                valueClass="font-semibold"
              />
              <MobileRow
                label="Netto"
                value={`${yearSummary.totalNet > 0 ? '+' : ''}${formatCurrency(yearSummary.totalNet)}`}
                valueClass={`font-semibold ${
                  yearSummary.totalNet >= 0 ? 'text-success' : 'text-danger'
                }`}
                span={2}
              />
            </div>
          </Card>
        </div>
      </section>

      {/* Asset Allocation */}
      {allocation.entries.length > 0 ? (
        <section className="flex flex-col gap-3">
          <SectionTitle title="Asset Allocation" />
          <Card>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
              <div className="relative self-center">
                <AllocationDonut data={allocation.entries} size={190} />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="eyebrow">Total</span>
                  <span className="text-base font-semibold tabular text-white">
                    {formatCurrency(allocation.total, { compact: true })}
                  </span>
                </div>
              </div>
              <div className="flex-1 flex flex-col gap-1.5">
                {allocation.entries.map((e) => (
                  <div key={e.label} className="flex items-center gap-3 rounded-lg px-2 py-2">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: e.color }} />
                    <span className="flex-1 text-[13px] text-white/85">{e.label}</span>
                    <span className="text-[13px] font-medium tabular text-white">
                      {formatCurrency(e.amount)}
                    </span>
                    <span className="w-12 text-right text-xs tabular text-white/40">
                      {Math.round(e.value * 100)} %
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </section>
      ) : null}

      {/* Expense Analysis */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold tracking-tight text-white/90">
            Ausgaben-Analyse · {range === 'monthly' ? 'Monat' : range === 'yearly' ? 'Jahr' : 'Gesamt'}
          </h2>
          <div className="flex gap-0.5 rounded-lg border border-white/[0.08] bg-white/[0.025] p-0.5">
            {(['monthly', 'yearly', 'all'] as Range[]).map((r) => {
              const active = r === range;
              return (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                    active ? 'bg-white/[0.08] text-white' : 'text-white/55 hover:text-white'
                  }`}
                >
                  {r === 'monthly' ? 'Monat' : r === 'yearly' ? 'Jahr' : 'Gesamt'}
                </button>
              );
            })}
          </div>
        </div>
        {breakdownTotal > 0 ? (
          <Card padded={false}>
            <div className="flex flex-col p-3">
              {breakdown.map((e, i) => {
                const cat = e.categoryId ? categoriesById[e.categoryId] : null;
                return (
                  <motion.div
                    key={e.categoryId ?? 'none'}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, delay: Math.min(i * 0.012, 0.16) }}
                    className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-white/[0.03] transition-colors"
                  >
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-lg"
                      style={{ backgroundColor: withAlpha(colorFor(cat), 0.12) }}
                    >
                      {renderCategoryIcon(cat, 16)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-white">
                        {cat?.name ?? 'Ohne Kategorie'}
                      </p>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/[0.05]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.round(e.share * 100)}%`,
                            backgroundColor: colorFor(cat),
                          }}
                        />
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-[13px] font-semibold tabular text-white">
                        {formatCurrency(e.amount)}
                      </span>
                      <span className="text-[10px] tabular text-white/40">
                        {Math.round(e.share * 100)} %
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </Card>
        ) : (
          <Card>
            <p className="py-6 text-center text-sm text-white/45">
              Keine Ausgaben in diesem Zeitraum.
            </p>
          </Card>
        )}
      </section>

      {/* Averages */}
      {avgPerCategory.length > 0 ? (
        <section className="flex flex-col gap-3">
          <SectionTitle title="Durchschnitt pro Monat · letzte 3 Monate" />
          <Card padded={false}>
            <div className="flex flex-col p-3">
              {avgPerCategory.slice(0, 8).map((e) => {
                const cat = categoriesById[e.categoryId];
                return (
                  <div
                    key={e.categoryId}
                    className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-white/[0.03] transition-colors"
                  >
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-lg"
                      style={{ backgroundColor: withAlpha(colorFor(cat), 0.12) }}
                    >
                      {renderCategoryIcon(cat, 14)}
                    </div>
                    <span className="flex-1 text-[13px] text-white truncate">
                      {cat?.name ?? 'Unbekannt'}
                    </span>
                    <span className="text-[13px] font-medium tabular text-white/80">
                      Ø {formatCurrency(e.avg)}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>
        </section>
      ) : null}
    </PageTransition>
  );
}

// =====================================================================
// Subcomponents
// =====================================================================

function SummaryStat({
  label,
  value,
  sub,
  tone,
  icon: Icon,
  yoy,
  yoyYear,
  yoyHigherIsBetter,
}: {
  label: string;
  value: string;
  sub: string;
  tone: 'success' | 'danger' | 'muted' | 'accent';
  icon: typeof Wallet;
  yoy?: number | null;
  yoyYear?: number;
  yoyHigherIsBetter?: boolean;
}) {
  const toneClass =
    tone === 'success'
      ? 'text-success'
      : tone === 'danger'
      ? 'text-danger'
      : tone === 'accent'
      ? 'text-accent'
      : 'text-white';
  const yoyColorClass =
    yoy == null
      ? 'text-white/35'
      : yoy >= 0
      ? yoyHigherIsBetter
        ? 'text-success'
        : 'text-danger'
      : yoyHigherIsBetter
      ? 'text-danger'
      : 'text-success';
  return (
    <Card padded={false}>
      <div className="p-3.5">
        <div className="flex items-center justify-between">
          <p className="eyebrow">{label}</p>
          <Icon className={`h-3.5 w-3.5 ${toneClass}`} strokeWidth={2.4} />
        </div>
        <p
          className={`mt-2 text-lg font-semibold tabular ${toneClass}`}
          style={{ letterSpacing: '-0.02em' }}
        >
          {value}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-white/40">{sub}</p>
        {yoy != null && yoyYear ? (
          <p className={`mt-1 truncate text-[10px] tabular font-medium ${yoyColorClass}`}>
            {yoy > 0 ? '+' : ''}{Math.round(yoy)} % vs. {yoyYear}
          </p>
        ) : null}
      </div>
    </Card>
  );
}

function HighlightCard({
  label,
  metric,
  value,
  tone,
  icon: Icon,
}: {
  label: string;
  metric: string;
  value: string;
  tone: 'success' | 'danger' | 'muted';
  icon: typeof TrendingUp;
}) {
  const toneClass =
    tone === 'success' ? 'text-success' : tone === 'danger' ? 'text-danger' : 'text-white';
  const bgClass =
    tone === 'success'
      ? 'bg-success/8 border-success/20'
      : tone === 'danger'
      ? 'bg-danger/8 border-danger/20'
      : 'bg-white/[0.025] border-white/[0.08]';
  return (
    <div className={`rounded-xl border ${bgClass} p-3.5`}>
      <div className="flex items-center justify-between">
        <p className="eyebrow">{label}</p>
        <Icon className={`h-3.5 w-3.5 ${toneClass}`} strokeWidth={2.4} />
      </div>
      <p className={`mt-2 text-base font-semibold capitalize ${toneClass}`}>
        {metric}
      </p>
      <p className={`mt-0.5 text-xs tabular ${toneClass}`}>{value}</p>
    </div>
  );
}

function MobileRow({
  label,
  value,
  valueClass = '',
  span,
}: {
  label: string;
  value: string;
  valueClass?: string;
  span?: number;
}) {
  return (
    <div className={`flex items-baseline justify-between ${span === 2 ? 'col-span-2' : ''}`}>
      <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">{label}</span>
      <span className={`text-[13px] tabular text-white ${valueClass}`}>{value}</span>
    </div>
  );
}

function Th({
  children,
  align = 'left',
}: {
  children: React.ReactNode;
  align?: 'left' | 'right';
}) {
  return (
    <th
      className={`px-3 py-2.5 eyebrow font-medium ${align === 'right' ? 'text-right' : 'text-left'}`}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  align = 'left',
  mono,
}: {
  children: React.ReactNode;
  align?: 'left' | 'right';
  mono?: boolean;
}) {
  return (
    <td
      className={`px-3 py-2.5 text-white/80 ${align === 'right' ? 'text-right' : 'text-left'} ${
        mono ? 'tabular' : ''
      }`}
    >
      {children}
    </td>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="inline-flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />
      {label}
    </div>
  );
}
