import { motion, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';

interface CardProps extends HTMLMotionProps<'div'> {
  children: ReactNode;
  hover?: boolean;
  padded?: boolean;
  className?: string;
}

export function Card({
  children,
  hover = false,
  padded = true,
  className = '',
  ...motionProps
}: CardProps) {
  return (
    <motion.div
      whileHover={hover ? { y: -1 } : undefined}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      className={[
        'glass overflow-hidden',
        hover ? 'glass-hover cursor-pointer' : '',
        padded ? 'p-5' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...motionProps}
    >
      {children}
    </motion.div>
  );
}
