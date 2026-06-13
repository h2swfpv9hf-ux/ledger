import { memo } from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { NavItem } from '../types';

interface NavigationItemProps {
  item: NavItem;
  variant: 'sidebar' | 'bottom';
}

function NavigationItemImpl({ item, variant }: NavigationItemProps) {
  const Icon = item.icon;

  if (variant === 'bottom') {
    return (
      <NavLink to={item.to} end={item.to === '/'} className="flex-1">
        {({ isActive }) => (
          <div className="relative flex flex-col items-center justify-center gap-1 py-1.5">
            <Icon
              className={`h-[20px] w-[20px] transition-colors duration-150 ${
                isActive ? 'text-accent' : 'text-white/45'
              }`}
              strokeWidth={isActive ? 2.4 : 1.9}
            />
            <span
              className={`text-[10px] font-medium tracking-tight transition-colors duration-150 ${
                isActive ? 'text-white' : 'text-white/45'
              }`}
            >
              {item.label}
            </span>
          </div>
        )}
      </NavLink>
    );
  }

  return (
    <NavLink to={item.to} end={item.to === '/'} className="block">
      {({ isActive }) => (
        <div
          className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors duration-150 ${
            isActive
              ? 'bg-white/[0.06] text-white'
              : 'text-white/55 hover:text-white hover:bg-white/[0.03]'
          }`}
        >
          {isActive ? (
            <motion.span
              layoutId="sidebar-active"
              className="absolute left-0 h-5 w-[2px] rounded-r-full bg-accent"
              transition={{ type: 'spring', stiffness: 500, damping: 34 }}
            />
          ) : null}
          <Icon
            className={`h-[17px] w-[17px] transition-colors ${
              isActive ? 'text-accent' : 'text-white/55 group-hover:text-white'
            }`}
            strokeWidth={isActive ? 2.2 : 1.9}
          />
          <span>{item.label}</span>
        </div>
      )}
    </NavLink>
  );
}

export const NavigationItem = memo(NavigationItemImpl);
