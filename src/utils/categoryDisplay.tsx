import { CircleDashed, type LucideIcon } from 'lucide-react';
import { CATEGORY_ICONS } from '../data/categories';
import type { DbCategory } from '../lib/types';

const FALLBACK_COLOR = '#8B92A9';

/** Cheap detection: does the icon field contain at least one emoji? */
export function isEmoji(s: string | undefined | null): boolean {
  if (!s) return false;
  return /\p{Extended_Pictographic}/u.test(s);
}

/**
 * Returns the lucide icon for a category whose `icon` field is a
 * known string key (legacy from seed). Returns null when the icon is
 * meant to be rendered as emoji.
 */
export function iconFor(category: DbCategory | null | undefined): LucideIcon | null {
  if (!category) return CircleDashed;
  if (isEmoji(category.icon)) return null;
  return CATEGORY_ICONS[category.icon] ?? CircleDashed;
}

export function colorFor(category: DbCategory | null | undefined): string {
  return category?.color ?? FALLBACK_COLOR;
}

export function withAlpha(hex: string, alpha: number): string {
  const m = hex.replace('#', '');
  if (m.length !== 6) return `rgba(139, 146, 169, ${alpha})`;
  const r = parseInt(m.slice(0, 2), 16);
  const g = parseInt(m.slice(2, 4), 16);
  const b = parseInt(m.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Pre-rendered icon node, switching between emoji and Lucide SVG.
 * Centralizes the visual so every consumer renders identically.
 */
export function renderCategoryIcon(
  category: DbCategory | null | undefined,
  size: number = 18,
): React.ReactNode {
  const color = colorFor(category);
  if (category && isEmoji(category.icon)) {
    return (
      <span style={{ fontSize: size + 2, lineHeight: 1 }} aria-hidden>
        {category.icon}
      </span>
    );
  }
  const Icon = iconFor(category) ?? CircleDashed;
  return <Icon style={{ color, width: size, height: size }} strokeWidth={2} />;
}
