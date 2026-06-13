import { Plus } from 'lucide-react';
import { useQuickAdd } from '../context/QuickAddContext';

export function FloatingAddButton() {
  const { show } = useQuickAdd();
  return (
    <button
      onClick={show}
      aria-label="Transaktion hinzufügen"
      className="hidden lg:flex fixed z-40 right-8 bottom-8 h-14 w-14 items-center justify-center rounded-xl bg-accent text-bg-deep border border-accent/40 shadow-glow transition-transform duration-150 hover:scale-105 active:scale-95"
    >
      <Plus className="h-6 w-6" strokeWidth={2.8} />
    </button>
  );
}
