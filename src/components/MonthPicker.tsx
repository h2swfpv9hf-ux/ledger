import { ChevronLeft, ChevronRight } from 'lucide-react';

interface MonthPickerProps {
  /** YYYY-MM */
  month: string;
  onChange: (month: string) => void;
  /** Optional upper limit (YYYY-MM). Default unrestricted. */
  max?: string;
  /** Optional lower limit (YYYY-MM). */
  min?: string;
}

function parseMonth(m: string): Date {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1);
}
function formatMonth(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function MonthPicker({ month, onChange, max, min }: MonthPickerProps) {
  const d = parseMonth(month);
  const label = new Intl.DateTimeFormat('de-AT', { month: 'long', year: 'numeric' }).format(d);

  const prev = formatMonth(new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const next = formatMonth(new Date(d.getFullYear(), d.getMonth() + 1, 1));

  const disablePrev = min ? prev < min : false;
  const disableNext = max ? next > max : false;

  return (
    <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-white/[0.025] p-1">
      <button
        type="button"
        onClick={() => !disablePrev && onChange(prev)}
        disabled={disablePrev}
        aria-label="Vorheriger Monat"
        className="flex h-8 w-8 items-center justify-center rounded-md text-white/70 hover:bg-white/[0.06] hover:text-white transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={2.4} />
      </button>
      <span
        className="min-w-[140px] px-2 text-center text-[13px] font-semibold text-white capitalize tabular"
        style={{ letterSpacing: '-0.01em' }}
      >
        {label}
      </span>
      <button
        type="button"
        onClick={() => !disableNext && onChange(next)}
        disabled={disableNext}
        aria-label="Nächster Monat"
        className="flex h-8 w-8 items-center justify-center rounded-md text-white/70 hover:bg-white/[0.06] hover:text-white transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
      >
        <ChevronRight className="h-4 w-4" strokeWidth={2.4} />
      </button>
    </div>
  );
}

export function YearPicker({
  year,
  onChange,
  max,
}: {
  year: number;
  onChange: (y: number) => void;
  max?: number;
}) {
  const disableNext = max != null && year + 1 > max;
  return (
    <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-white/[0.025] p-1">
      <button
        type="button"
        onClick={() => onChange(year - 1)}
        aria-label="Vorheriges Jahr"
        className="flex h-8 w-8 items-center justify-center rounded-md text-white/70 hover:bg-white/[0.06] hover:text-white transition-colors"
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={2.4} />
      </button>
      <span
        className="min-w-[80px] px-2 text-center text-[13px] font-semibold text-white tabular"
        style={{ letterSpacing: '-0.01em' }}
      >
        {year}
      </span>
      <button
        type="button"
        onClick={() => !disableNext && onChange(year + 1)}
        disabled={disableNext}
        aria-label="Nächstes Jahr"
        className="flex h-8 w-8 items-center justify-center rounded-md text-white/70 hover:bg-white/[0.06] hover:text-white transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
      >
        <ChevronRight className="h-4 w-4" strokeWidth={2.4} />
      </button>
    </div>
  );
}

export function formatMonthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function currentMonthKey(): string {
  return formatMonthKey(new Date());
}

export function monthStart(month: string): Date {
  return parseMonth(month);
}
export function monthEnd(month: string): Date {
  const d = parseMonth(month);
  return new Date(d.getFullYear(), d.getMonth() + 1, 1);
}
