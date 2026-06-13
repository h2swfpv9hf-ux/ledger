import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  RefreshCw,
  Sparkles,
  Info,
  TrendingUp,
  Lightbulb,
  CheckCircle2,
  AlertTriangle,
  Eye,
} from 'lucide-react';
import {
  generateAiInsights,
  hasAiConfigured,
  type AiInsight,
  type InsightCategory,
} from '../lib/aiInsights';
import { useBudgets, useCategories, useTransactions } from '../context/DataContext';

interface AiInsightsPanelProps {
  compact?: boolean;
  maxItems?: number;
}

const CATEGORY_META: Record<
  InsightCategory,
  { label: string; icon: typeof Sparkles; accent: string; bg: string; ring: string }
> = {
  pattern: {
    label: 'Muster',
    icon: TrendingUp,
    accent: 'text-white',
    bg: 'bg-white/[0.04]',
    ring: 'ring-white/10',
  },
  tip: {
    label: 'Tipp',
    icon: Lightbulb,
    accent: 'text-warning',
    bg: 'bg-warning/[0.06]',
    ring: 'ring-warning/20',
  },
  win: {
    label: 'Erfolg',
    icon: CheckCircle2,
    accent: 'text-success',
    bg: 'bg-success/[0.06]',
    ring: 'ring-success/20',
  },
  warning: {
    label: 'Achtung',
    icon: AlertTriangle,
    accent: 'text-danger',
    bg: 'bg-danger/[0.06]',
    ring: 'ring-danger/20',
  },
  observation: {
    label: 'Beobachtung',
    icon: Eye,
    accent: 'text-white/80',
    bg: 'bg-white/[0.03]',
    ring: 'ring-white/10',
  },
};

export function AiInsightsPanel({ compact = false, maxItems = 7 }: AiInsightsPanelProps) {
  const { transactions } = useTransactions();
  const { categories } = useCategories();
  const { budgets } = useBudgets();
  const aiEnabled = hasAiConfigured();

  const [items, setItems] = useState<AiInsight[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (force = false) => {
    if (!aiEnabled) return;
    if (transactions.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const r = await generateAiInsights(transactions, categories, budgets, { force });
      setItems(r);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions.length, budgets.length, aiEnabled]);

  if (!aiEnabled) {
    return (
      <div className="flex flex-col gap-3">
        <SectionHeader title="AI Insights" />
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.05] ring-1 ring-inset ring-white/[0.08]">
              <Info className="h-[18px] w-[18px] text-white/70" strokeWidth={2} />
            </div>
            <div>
              <p className="text-[15px] font-medium text-white">AI nicht aktiviert</p>
              <p className="mt-1 text-xs text-white/55 leading-relaxed">
                Setze <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px]">VITE_ANTHROPIC_API_KEY</code> in
                deiner <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px]">.env.local</code> für personalisierte Insights.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0 && !loading && !error) return null;

  const visible = items.slice(0, maxItems);

  // Find the "headline" insight — first warning or win for hero spot
  const heroInsight =
    visible.find((i) => i.category === 'warning') ??
    visible.find((i) => i.category === 'win') ??
    visible.find((i) => i.category === 'tip') ??
    visible[0];
  const rest = visible.filter((i) => i.id !== heroInsight?.id);

  return (
    <div className="flex flex-col gap-3">
      <SectionHeader
        title="AI Insights"
        actions={
          <button
            onClick={() => void load(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.10] bg-white/[0.02] px-2.5 py-1 text-[11px] font-medium text-white/70 hover:text-white hover:bg-white/[0.05] transition-colors disabled:opacity-40"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Lädt' : 'Erneuern'}
          </button>
        }
      />

      {error ? (
        <div className="rounded-xl border border-danger/30 bg-danger/[0.06] p-3">
          <p className="text-xs text-danger">AI Fehler: {error}</p>
        </div>
      ) : null}

      {heroInsight ? (
        <HeroInsight insight={heroInsight} />
      ) : null}

      {rest.length > 0 ? (
        <div className={`grid gap-2.5 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
          {rest.map((ins, i) => (
            <InsightCard key={ins.id} insight={ins} delay={i * 0.04} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

// =====================================================================
// Hero — most prominent insight (warning/win/tip)
// =====================================================================

function HeroInsight({ insight }: { insight: AiInsight }) {
  const meta = CATEGORY_META[insight.category];
  const Icon = meta.icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`relative overflow-hidden rounded-2xl border border-white/[0.08] ${meta.bg} p-5`}
    >
      {/* subtle accent glow */}
      <div
        className={`pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full blur-3xl opacity-30 ${
          insight.category === 'win'
            ? 'bg-success'
            : insight.category === 'warning'
            ? 'bg-danger'
            : insight.category === 'tip'
            ? 'bg-warning'
            : 'bg-white'
        }`}
      />
      <div className="relative flex items-start gap-4">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${meta.bg} ${meta.ring}`}
        >
          <Icon className={`h-5 w-5 ${meta.accent}`} strokeWidth={2} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className={`text-[10px] uppercase tracking-[0.16em] font-medium ${meta.accent}`}>
              {meta.label}
            </span>
            {insight.comparison ? (
              <span className="text-[10px] text-white/40 tabular">
                · {insight.comparison}
              </span>
            ) : null}
          </div>
          <p
            className="text-base font-semibold leading-snug text-white"
            style={{ letterSpacing: '-0.015em' }}
          >
            {insight.title}
          </p>
          {insight.metric ? (
            <p
              className={`mt-2 text-2xl font-semibold tabular ${meta.accent}`}
              style={{ letterSpacing: '-0.025em' }}
            >
              {insight.metric}
            </p>
          ) : null}
          <p className="mt-2 text-xs text-white/65 leading-relaxed">
            {insight.detail}
          </p>
          {insight.tip ? (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-white/[0.06] bg-bg-deep/40 px-3 py-2">
              <Lightbulb className="h-3.5 w-3.5 shrink-0 text-warning mt-0.5" strokeWidth={2.2} />
              <p className="text-xs text-white/80 leading-relaxed">{insight.tip}</p>
            </div>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}

// =====================================================================
// Secondary insight cards
// =====================================================================

function InsightCard({ insight, delay }: { insight: AiInsight; delay: number }) {
  const meta = CATEGORY_META[insight.category];
  const Icon = meta.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay }}
      className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 transition-colors hover:border-white/[0.12] hover:bg-white/[0.035]"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="inline-flex items-center gap-1.5">
          <Icon className={`h-3.5 w-3.5 ${meta.accent}`} strokeWidth={2.2} />
          <span className={`text-[10px] uppercase tracking-[0.14em] font-medium ${meta.accent}`}>
            {meta.label}
          </span>
        </div>
        {insight.comparison ? (
          <span className="text-[10px] tabular text-white/40">{insight.comparison}</span>
        ) : null}
      </div>

      <p className="text-[13px] font-medium leading-snug text-white">
        {insight.title}
      </p>

      {insight.metric ? (
        <p
          className={`mt-1.5 text-lg font-semibold tabular ${meta.accent}`}
          style={{ letterSpacing: '-0.02em' }}
        >
          {insight.metric}
        </p>
      ) : null}

      <p className="mt-1.5 text-[11px] text-white/55 leading-relaxed">
        {insight.detail}
      </p>

      {insight.tip ? (
        <div className="mt-2.5 hairline-t pt-2 flex items-start gap-1.5">
          <Lightbulb className="h-3 w-3 shrink-0 text-warning mt-0.5" strokeWidth={2.2} />
          <p className="text-[11px] text-white/70 leading-relaxed">{insight.tip}</p>
        </div>
      ) : null}
    </motion.div>
  );
}

function SectionHeader({ title, actions }: { title: string; actions?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-1">
      <h2 className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-white/90">
        <Sparkles className="h-4 w-4 text-white/70" strokeWidth={2.2} />
        {title}
        <span className="rounded-md border border-white/[0.10] bg-white/[0.04] text-white/60 text-[9px] px-1.5 py-0.5 uppercase tracking-[0.12em] font-medium">
          live
        </span>
      </h2>
      {actions}
    </div>
  );
}
