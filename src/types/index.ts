import type { LucideIcon } from 'lucide-react';

/**
 * UI-only types. DB-row shapes live in `src/lib/types.ts`.
 */

export type TransactionType = 'income' | 'expense';

export interface KPI {
  id: string;
  label: string;
  value: number;
  change: number;
  format: 'currency' | 'percent';
  trend: 'up' | 'down' | 'flat';
}

export type AppRoute =
  | '/'
  | '/transactions'
  | '/statistics'
  | '/investments'
  | '/accounts'
  | '/categories'
  | '/recurring'
  | '/more'
  | '/settings';

export interface NavItem {
  label: string;
  to: AppRoute;
  icon: LucideIcon;
}
