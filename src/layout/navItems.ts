import {
  Wallet,
  ArrowLeftRight,
  BarChart3,
  TrendingUp,
  Tags,
  LayoutGrid,
  Repeat2,
  Settings as SettingsIcon,
} from 'lucide-react';
import type { NavItem } from '../types';

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  { label: 'Wallet',         to: '/',             icon: Wallet },
  { label: 'Transaktionen',  to: '/transactions', icon: ArrowLeftRight },
  { label: 'Statistiken',    to: '/statistics',   icon: BarChart3 },
  { label: 'Investitionen',  to: '/investments',  icon: TrendingUp },
  { label: 'Konten',         to: '/accounts',     icon: LayoutGrid },
  { label: 'Kategorien',     to: '/categories',   icon: Tags },
  { label: 'Wiederkehrend',  to: '/recurring',    icon: Repeat2 },
  { label: 'Einstellungen',  to: '/settings',     icon: SettingsIcon },
];

export const BOTTOM_NAV_LEFT: NavItem[] = [
  { label: 'Wallet',        to: '/',             icon: Wallet },
  { label: 'Transaktionen', to: '/transactions', icon: ArrowLeftRight },
];

export const BOTTOM_NAV_RIGHT: NavItem[] = [
  { label: 'Statistiken', to: '/statistics', icon: BarChart3 },
  { label: 'Mehr',        to: '/more',       icon: LayoutGrid },
];
