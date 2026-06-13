import { motion } from 'framer-motion';

interface MiniChartProps {
  data: number[];
  height?: number;
  className?: string;
}

/**
 * Lightweight inline area chart placeholder.
 * Recharts integration is reserved for phase 2.
 */
export function MiniChart({ data, height = 140, className = '' }: MiniChartProps) {
  if (data.length < 2) return null;
  const width = 600; // viewBox width
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const stepX = width / (data.length - 1);

  const points = data.map((v, i) => {
    const x = i * stepX;
    const y = height - ((v - min) / range) * (height - 20) - 10;
    return [x, y] as const;
  });

  const linePath = points
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={`w-full ${className}`}
      style={{ height }}
    >
      <defs>
        <linearGradient id="mc-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FAFAFA" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FAFAFA" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="mc-stroke" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FAFAFA" />
          <stop offset="100%" stopColor="#D4D4D8" />
        </linearGradient>
      </defs>
      <motion.path
        d={areaPath}
        fill="url(#mc-fill)"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
      <motion.path
        d={linePath}
        fill="none"
        stroke="url(#mc-stroke)"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
}
