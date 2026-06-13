import type { DbTransaction } from '../lib/types';

export interface MonthAggregate {
  income: number;
  expense: number;
  net: number;
  savingsRate: number;
}

export function aggregateMonth(
  transactions: DbTransaction[],
  start: Date,
  end: Date,
): MonthAggregate {
  let income = 0;
  let expense = 0;
  for (const t of transactions) {
    const d = new Date(t.date);
    if (d < start || d >= end) continue;
    if (t.type === 'income') income += Number(t.amount);
    else expense += Number(t.amount);
  }
  const net = income - expense;
  const savingsRate = income > 0 ? net / income : 0;
  return { income, expense, net, savingsRate };
}

export interface CategoryBreakdownEntry {
  categoryId: string | null;
  amount: number;
  share: number;
}

export function buildCategoryBreakdown(
  transactions: DbTransaction[],
  start: Date,
  end: Date,
): CategoryBreakdownEntry[] {
  const sums = new Map<string | null, number>();
  let total = 0;
  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    const d = new Date(t.date);
    if (d < start || d >= end) continue;
    const k = t.category_id ?? null;
    sums.set(k, (sums.get(k) ?? 0) + Number(t.amount));
    total += Number(t.amount);
  }
  const entries: CategoryBreakdownEntry[] = [];
  sums.forEach((amount, categoryId) =>
    entries.push({
      categoryId,
      amount,
      share: total > 0 ? amount / total : 0,
    }),
  );
  return entries.sort((a, b) => b.amount - a.amount);
}

export interface BudgetForecast {
  totalLimit: number;
  spent: number;
  remaining: number;
  perDayRemaining: number;
  daysLeft: number;
  forecastSpend: number;
  forecastOverPct: number | null;
}

export function computeBudgetForecast(
  totalLimit: number,
  spent: number,
  now: Date = new Date(),
): BudgetForecast {
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const day = now.getDate();
  const daysLeft = Math.max(daysInMonth - day, 0);
  const remaining = Math.max(totalLimit - spent, -Infinity);
  const perDayRemaining = daysLeft > 0 ? Math.max(remaining, 0) / daysLeft : 0;
  const forecastSpend = day > 0 && totalLimit > 0 ? (spent / day) * daysInMonth : 0;
  const forecastOverPct =
    totalLimit > 0 && forecastSpend > 0
      ? ((forecastSpend - totalLimit) / totalLimit) * 100
      : null;
  return {
    totalLimit,
    spent,
    remaining,
    perDayRemaining,
    daysLeft,
    forecastSpend,
    forecastOverPct,
  };
}
