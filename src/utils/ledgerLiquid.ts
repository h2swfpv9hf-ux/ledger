import type { DbAccount, DbInvestmentMovement, DbTransaction } from '../lib/types';

/**
 * Ledger's authoritative "what your liquid total should be" number.
 *
 *  liquid = Σ initial_balance (non-investment accounts)
 *         + Σ income transactions
 *         − Σ expense transactions
 *         − Σ investment movement amounts
 *
 *   movement.amount > 0  = bought a position → liquide sank um amount
 *   movement.amount < 0  = sold → liquide stieg um |amount|
 *
 * This is computed live on the client and doesn't depend on accounts.balance,
 * which the user maintains separately as the "real bank state" for comparison.
 */
export function computeLedgerLiquid(
  accounts: DbAccount[],
  transactions: DbTransaction[],
  movements: DbInvestmentMovement[],
): number {
  let total = 0;
  for (const a of accounts) {
    if (a.type === 'investment') continue;
    total += Number(a.initial_balance);
  }
  for (const t of transactions) {
    const amt = Number(t.amount);
    if (t.type === 'income') total += amt;
    else total -= amt;
  }
  for (const m of movements) {
    total -= Number(m.amount);
  }
  return total;
}

/** Same as above, but evaluated only up to (and including) a specific month. */
export function computeLedgerLiquidAtMonth(
  accounts: DbAccount[],
  transactions: DbTransaction[],
  movements: DbInvestmentMovement[],
  monthKey: string, // YYYY-MM
): number {
  const [y, m] = monthKey.split('-').map(Number);
  const monthEnd = new Date(y, m, 1).getTime();

  let total = 0;
  for (const a of accounts) {
    if (a.type === 'investment') continue;
    total += Number(a.initial_balance);
  }
  for (const t of transactions) {
    if (new Date(t.date).getTime() >= monthEnd) continue;
    const amt = Number(t.amount);
    if (t.type === 'income') total += amt;
    else total -= amt;
  }
  for (const mv of movements) {
    if (new Date(mv.date).getTime() >= monthEnd) continue;
    total -= Number(mv.amount);
  }
  return total;
}

/** Sum of user-entered real balances for liquid (non-investment) accounts. */
export function computeRealLiquid(accounts: DbAccount[]): number {
  return accounts
    .filter((a) => a.type !== 'investment')
    .reduce((s, a) => s + Number(a.balance), 0);
}
