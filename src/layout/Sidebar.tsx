import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { NavigationItem } from '../components/NavigationItem';
import { SIDEBAR_NAV_ITEMS } from './navItems';
import { useAuth } from '../context/AuthContext';
import { useQuickAdd } from '../context/QuickAddContext';

export function Sidebar() {
  const { show } = useQuickAdd();
  return (
    <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[260px] flex-col border-r border-white/[0.06] bg-bg-deep/60 px-5 py-7 z-20">
      <Logo />

      <button
        onClick={show}
        className="mt-7 inline-flex items-center justify-center gap-2 rounded-lg bg-accent text-bg-deep py-2.5 text-sm font-semibold border border-accent/40 shadow-glow-soft transition-shadow hover:shadow-glow"
      >
        <Plus className="h-4 w-4" strokeWidth={2.6} />
        Transaktion hinzufügen
      </button>

      <nav className="mt-6 flex flex-col gap-0.5">
        {SIDEBAR_NAV_ITEMS.map((item) => (
          <NavigationItem key={item.to} item={item} variant="sidebar" />
        ))}
      </nav>

      <div className="mt-auto">
        <UserCard />
      </div>
    </aside>
  );
}

function Logo() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="flex items-center gap-2.5"
    >
      <div className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-accent shadow-glow-soft border border-accent/40">
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-bg-deep" fill="none">
          <path
            d="M6 4v16h12"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17" cy="9" r="2" fill="currentColor" />
        </svg>
      </div>
      <div className="flex flex-col leading-tight">
        <span className="text-[15px] font-semibold tracking-tight text-white">Ledger</span>
        <span className="eyebrow">Finance</span>
      </div>
    </motion.div>
  );
}

function UserCard() {
  const { user, signOut } = useAuth();
  const email = user?.email ?? '';
  const localPart = email.split('@')[0] || 'Du';
  const initials = (localPart.match(/[a-zA-ZäöüÄÖÜ]/g) ?? [localPart[0] ?? 'L'])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <button
      onClick={() => signOut()}
      title="Abmelden"
      className="flex w-full items-center gap-3 rounded-lg p-2 hover:bg-white/[0.04] transition-colors duration-200 text-left"
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/[0.04] border border-white/10 text-xs font-semibold text-white">
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">
          {localPart.charAt(0).toUpperCase() + localPart.slice(1)}
        </p>
        <p className="truncate text-xs text-white/40">{email || 'kein Account'}</p>
      </div>
    </button>
  );
}
