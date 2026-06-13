import { memo, useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  format: (n: number) => string;
  /** Animation duration in ms. */
  duration?: number;
}

/**
 * RAF-based smooth interpolation from previous to next value.
 * Cheaper than framer-motion's number animations for the dashboard KPIs
 * because it doesn't allocate a motion component per render.
 */
function AnimatedNumberImpl({ value, format, duration = 600 }: AnimatedNumberProps) {
  // Sanitize: non-finite → 0 internally, display "—" externally
  const safe = Number.isFinite(value) ? value : 0;
  const prevRef = useRef(safe);
  const [display, setDisplay] = useState(safe);

  useEffect(() => {
    if (!Number.isFinite(value)) {
      prevRef.current = 0;
      setDisplay(0);
      return;
    }
    const start = prevRef.current;
    const delta = value - start;
    if (delta === 0) return;

    let raf = 0;
    const t0 = performance.now();

    const step = (now: number) => {
      const t = Math.min((now - t0) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(start + delta * eased);
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        prevRef.current = value;
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  if (!Number.isFinite(value)) return <>—</>;
  return <>{format(display)}</>;
}

export const AnimatedNumber = memo(AnimatedNumberImpl);
