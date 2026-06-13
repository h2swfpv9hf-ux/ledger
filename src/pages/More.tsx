import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { PageTransition } from '../components/PageTransition';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { SIDEBAR_NAV_ITEMS } from '../layout/navItems';

const HIDDEN_ON_MORE = new Set(['/', '/transactions', '/statistics']);

export function More() {
  const items = SIDEBAR_NAV_ITEMS.filter((i) => !HIDDEN_ON_MORE.has(i.to));

  return (
    <PageTransition>
      <PageHeader eyebrow="Menü" title="Mehr" subtitle="Alle weiteren Bereiche." />

      <Card padded={false}>
        <div className="flex flex-col p-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="flex w-full items-center gap-3.5 rounded-xl px-2 py-3 text-left transition-colors duration-150 hover:bg-white/[0.03]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.03] ring-1 ring-inset ring-white/[0.04]">
                  <Icon className="h-[18px] w-[18px] text-white/70" strokeWidth={2} />
                </div>
                <span className="flex-1 text-sm font-medium text-white">{item.label}</span>
                <ChevronRight className="h-4 w-4 text-white/30" />
              </Link>
            );
          })}
        </div>
      </Card>
    </PageTransition>
  );
}
