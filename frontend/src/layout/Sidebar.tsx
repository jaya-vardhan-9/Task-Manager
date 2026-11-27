import { useQuery } from '@tanstack/react-query';
import { NavLink } from 'react-router-dom';
import {
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Settings,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import api from '../api/axios';
import type { Stats } from '../types';
import { useAuth } from '../context/AuthContext';
import { cn, initials } from '../lib/utils';

const navItems = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, countKey: null },
  { name: 'Tasks', href: '/tasks', icon: CheckSquare, countKey: 'active' as const },
  { name: 'Projects', href: '/projects', icon: FolderKanban, countKey: null },
  { name: 'Trash', href: '/trash', icon: Trash2, countKey: 'trashed' as const },
  { name: 'Settings', href: '/settings', icon: Settings, countKey: null },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

function formatCount(value: number) {
  return value > 99 ? '99+' : String(value);
}

export const Sidebar = ({ open, onClose }: SidebarProps) => {
  const { user, logout } = useAuth();

  const statsQuery = useQuery({
    queryKey: ['stats', 'overview'],
    queryFn: async () => {
      const { data } = await api.get<Stats>('/stats/overview');
      return data;
    },
    staleTime: 30_000,
  });

  return (
    <aside
      className={cn(
        'glass-strong fixed inset-y-0 left-0 z-50 flex h-screen w-[256px] flex-col border-r border-border',
        'transition-transform duration-150 ease-out',
        open ? 'translate-x-0' : '-translate-x-full',
        'md:static md:z-auto md:w-auto md:translate-x-0',
      )}
    >
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
        <NavLink to="/dashboard" className="flex min-w-0 items-center gap-3" onClick={onClose}>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-input)] border border-primary/50 bg-primary text-on-primary shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_45%,transparent)]">
            <Terminal className="size-[18px]" strokeWidth={2} />
          </span>
          <span className="blink-cursor truncate font-mono text-[15px] font-medium tracking-tight text-text lg:inline hidden md:hidden lg:inline">
            task_manager
          </span>
        </NavLink>
        <button
          type="button"
          onClick={onClose}
          className="flex size-8 items-center justify-center rounded-[var(--radius-input)] text-text-muted hover:bg-surface-2 hover:text-text md:hidden"
          aria-label="Close menu"
        >
          <X className="size-[18px]" strokeWidth={1.75} />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-3" aria-label="Main">
        {navItems.map((item) => {
          const Icon = item.icon;
          const count = item.countKey ? statsQuery.data?.[item.countKey] ?? 0 : 0;
          return (
            <NavLink
              key={item.name}
              to={item.href}
              title={item.name}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'relative flex h-10 items-center gap-3 rounded-[var(--radius-input)] px-3 text-sm font-medium text-text-muted transition duration-150',
                  'hover:bg-surface-2 hover:text-text',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                  'md:justify-center md:px-0 lg:justify-start lg:px-3',
                  isActive && 'bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-primary hover:text-primary',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary md:-left-2 lg:left-0" />
                  )}
                  <span className="relative flex size-5 shrink-0 items-center justify-center">
                    <Icon className="size-[18px]" strokeWidth={1.75} />
                    {count > 0 && (
                      <span className="absolute -top-1.5 -right-2 hidden size-2 rounded-full bg-primary md:block lg:hidden" />
                    )}
                  </span>
                  <span className="truncate md:hidden lg:inline">{isActive ? `> ${item.name}` : item.name}</span>
                  {count > 0 && (
                    <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-[var(--radius-pill)] bg-primary/15 px-1.5 font-mono text-[11px] font-semibold text-primary tabular-nums md:hidden lg:inline-flex">
                      {formatCount(count)}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-[var(--radius-input)] px-1 py-1 md:justify-center lg:justify-start">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-xs font-semibold text-on-primary">
            {initials(user?.displayName)}
          </span>
          <div className="min-w-0 md:hidden lg:block">
            <p className="truncate text-sm font-medium text-text">{user?.displayName ?? 'User'}</p>
            <p className="truncate text-xs text-text-muted">{user?.email}</p>
          </div>
        </div>
        <div className="my-3 border-t border-border" />
        <button
          type="button"
          onClick={() => logout()}
          className="flex h-10 w-full items-center justify-start gap-3 rounded-[var(--radius-input)] px-3 text-sm font-medium text-text-muted transition duration-150 hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:justify-center md:px-0 lg:justify-start lg:px-3"
          aria-label="Sign out"
        >
          <LogOut className="size-[18px]" strokeWidth={1.75} />
          <span className="md:hidden lg:inline">Sign out</span>
        </button>
      </div>
    </aside>
  );
};
