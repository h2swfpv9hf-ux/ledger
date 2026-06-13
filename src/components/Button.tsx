import { motion, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children: ReactNode;
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  fullWidth?: boolean;
}

const variants: Record<Variant, string> = {
  primary:
    'bg-accent text-bg-deep hover:bg-accent-soft border border-accent/40 shadow-glow-soft hover:shadow-glow font-semibold',
  secondary:
    'bg-white/[0.04] text-white border border-white/[0.10] hover:bg-white/[0.07] hover:border-white/[0.16]',
  ghost: 'text-white/70 hover:text-white hover:bg-white/[0.05] border border-transparent',
  danger:
    'bg-danger/12 text-danger border border-danger/30 hover:bg-danger/18',
};

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-xs',
  md: 'h-10 px-4 text-[13px]',
  lg: 'h-12 px-5 text-sm',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  fullWidth,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 500, damping: 26 }}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium',
        'transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-accent/50',
        fullWidth ? 'w-full' : '',
        variants[variant],
        sizes[size],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ letterSpacing: '-0.005em' }}
      {...props}
    >
      {icon ? <span className="flex h-4 w-4 items-center justify-center">{icon}</span> : null}
      <span>{children}</span>
    </motion.button>
  );
}
