import { memo } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Card } from './Card';
import { AnimatedNumber } from './AnimatedNumber';
import type { KPI } from '../types';
import { formatCurrency, formatPercent, formatSignedPercent } from '../utils/format';

interface KPICardProps {
  kpi: KPI;
  delay?: number;
}

function KPICardImpl({ kpi, delay = 0 }: KPICardProps) {
  const formatter = kpi.format === 'currency' ? formatCurrency : formatPercent;

  const trendColor =
    kpi.trend === 'up'
      ? 'text-success'
      : kpi.trend === 'down'
      ? 'text-danger'
      : 'text-muted';

  const TrendIcon =
    kpi.trend === 'up' ? TrendingUp : kpi.trend === 'down' ? TrendingDown : Minus;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      <Card hover>
        <div className="flex flex-col gap-3">
          <span className="eyebrow">{kpi.label}</span>
          <span
            className="text-2xl font-semibold tabular text-white"
            style={{ letterSpacing: '-0.025em' }}
          >
            <AnimatedNumber value={kpi.value} format={formatter} />
          </span>
          <span className={`inline-flex items-center gap-1 text-[11px] ${trendColor}`}>
            <TrendIcon className="h-3 w-3" strokeWidth={2.4} />
            <span className="tabular font-medium">{formatSignedPercent(kpi.change)}</span>
            <span className="text-white/30 font-normal">vs. Vormonat</span>
          </span>
        </div>
      </Card>
    </motion.div>
  );
}

export const KPICard = memo(KPICardImpl);
