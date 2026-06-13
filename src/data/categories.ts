import {
  UtensilsCrossed,
  Car,
  ShoppingBag,
  Clapperboard,
  Briefcase,
  Home,
  HeartPulse,
  Repeat2,
  PiggyBank,
  CircleDashed,
  type LucideIcon,
} from 'lucide-react';

/**
 * Icon registry — maps the `icon` text stored on each DB category to a
 * Lucide React component. Categories whose `icon` field already contains
 * an emoji are rendered as text via {@link renderCategoryIcon}.
 */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  food: UtensilsCrossed,
  transport: Car,
  shopping: ShoppingBag,
  entertainment: Clapperboard,
  salary: Briefcase,
  housing: Home,
  health: HeartPulse,
  subscription: Repeat2,
  savings: PiggyBank,
  other: CircleDashed,
};
