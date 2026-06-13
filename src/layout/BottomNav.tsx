import { Plus } from 'lucide-react';
import { NavigationItem } from '../components/NavigationItem';
import { BOTTOM_NAV_LEFT, BOTTOM_NAV_RIGHT } from './navItems';
import { useQuickAdd } from '../context/QuickAddContext';

export function BottomNav() {
  const { show } = useQuickAdd();
  return (
    <nav className="lg:hidden fixed inset-x-0 bottom-0 z-30 safe-bottom">
      <div className="mx-3 mb-3 rounded-2xl border border-white/[0.08] bg-bg-deep/95 shadow-card">
        <div className="grid grid-cols-5 items-stretch px-2 py-1.5">
          {BOTTOM_NAV_LEFT.map((item) => (
            <NavigationItem key={item.to} item={item} variant="bottom" />
          ))}
          <div className="flex items-center justify-center">
            <button
              onClick={show}
              aria-label="Transaktion hinzufügen"
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-bg-deep border border-accent/40 shadow-glow ring-2 ring-bg-deep transition-transform duration-150 active:scale-95"
              style={{ marginTop: '-16px' }}
            >
              <Plus className="h-6 w-6" strokeWidth={2.8} />
            </button>
          </div>
          {BOTTOM_NAV_RIGHT.map((item) => (
            <NavigationItem key={item.to} item={item} variant="bottom" />
          ))}
        </div>
      </div>
    </nav>
  );
}
