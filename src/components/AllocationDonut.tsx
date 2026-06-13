import { motion } from 'framer-motion';

interface AllocationSlice {
  label: string;
  value: number; // 0..1
  color: string;
}

interface AllocationDonutProps {
  data: AllocationSlice[];
  size?: number;
}

export function AllocationDonut({ data, size = 180 }: AllocationDonutProps) {
  const radius = size / 2;
  const strokeWidth = 18;
  const r = radius - strokeWidth / 2 - 2;
  const c = 2 * Math.PI * r;

  let offset = 0;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle
        cx={radius}
        cy={radius}
        r={r}
        fill="none"
        stroke="rgba(255,255,255,0.04)"
        strokeWidth={strokeWidth}
      />
      {data.map((slice) => {
        const length = slice.value * c;
        const dash = `${length} ${c - length}`;
        const node = (
          <motion.circle
            key={slice.label}
            cx={radius}
            cy={radius}
            r={r}
            fill="none"
            stroke={slice.color}
            strokeWidth={strokeWidth}
            strokeDasharray={dash}
            strokeDashoffset={-offset}
            strokeLinecap="butt"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        );
        offset += length;
        return node;
      })}
    </svg>
  );
}
