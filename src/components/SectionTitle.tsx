import type { ReactNode } from 'react';

interface SectionTitleProps {
  title: string;
  action?: ReactNode;
}

export function SectionTitle({ title, action }: SectionTitleProps) {
  return (
    <div className="flex items-center justify-between px-1">
      <h2 className="text-sm font-semibold tracking-tight text-white/90">{title}</h2>
      {action ? <div className="text-xs text-accent">{action}</div> : null}
    </div>
  );
}
