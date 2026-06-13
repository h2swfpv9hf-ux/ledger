/**
 * Locale formatting for Austria (de-AT).
 * Currency: "€ 50,00", negatives: "-€ 50,00"
 * Long date: "06. Juni 2026"
 */

const LOCALE = 'de-AT';

const eur = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 2,
});

const eurCompact = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

const percent = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  maximumFractionDigits: 1,
});

const signedPercent = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  signDisplay: 'always',
  maximumFractionDigits: 1,
});

const dateShort = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: 'short',
});

const dateLong = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
});

const weekdayDate = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: '2-digit',
  month: 'long',
});

/**
 * de-AT outputs "€ 50,00". Browsers occasionally use a non-breaking space
 * — normalize to a regular space for consistent rendering.
 */
function clean(s: string): string {
  return s.replace(/ /g, ' ').replace(/ /g, ' ');
}

export function formatCurrency(value: number, opts?: { compact?: boolean }): string {
  return clean((opts?.compact ? eurCompact : eur).format(value));
}

export function formatPercent(value: number): string {
  return clean(percent.format(value));
}

export function formatSignedPercent(value: number): string {
  return clean(signedPercent.format(value / 100));
}

export function formatDate(iso: string): string {
  return clean(dateShort.format(new Date(iso)));
}

export function formatDateLong(iso: string): string {
  return clean(dateLong.format(new Date(iso)));
}

/** Group label like "Heute", "Gestern" or "Mo., 09. Juni". */
export function relativeDayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOf(now) - startOf(d)) / 86_400_000);
  if (diffDays === 0) return 'Heute';
  if (diffDays === 1) return 'Gestern';
  return clean(weekdayDate.format(d));
}

/** "Juni 2026" for monthly grouping. */
export function formatMonthLong(date: Date): string {
  return clean(
    new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' }).format(date),
  );
}

/** "06.06." short for chart axes. */
export function formatDayMonth(date: Date): string {
  return clean(
    new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit' }).format(date),
  );
}
