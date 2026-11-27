import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, Settings as SettingsIcon, LogOut, ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ModeToggle } from '../components/ModeToggle';
import { CreateTaskDialog } from '../components/tasks/CreateTaskDialog';
import { initials } from '../lib/utils';

interface PageHeaderProps {
  title: string;
  onMenuClick: () => void;
}

export const PageHeader = ({ title, onMenuClick }: PageHeaderProps) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    const q = search.trim();
    if (q) navigate(`/tasks?q=${encodeURIComponent(q)}`);
  };

  return (
    <header className="glass sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-input)] text-text-muted transition duration-150 hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:hidden"
          aria-label="Open menu"
        >
          <Menu className="size-5" strokeWidth={1.75} />
        </button>
        <h1 className="truncate font-mono text-base font-medium tracking-tight text-text">{title}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <form onSubmit={handleSearch} className="relative hidden sm:block">
          <span
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-primary"
            aria-hidden
          >
            &gt;
          </span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="search_tasks"
            aria-label="Search tasks"
            className="h-10 w-40 rounded-[var(--radius-input)] border border-border bg-surface-2 pl-7 pr-3 font-mono text-sm text-text placeholder:text-text-muted transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:w-64"
          />
        </form>

        <CreateTaskDialog size="sm" />

        <ModeToggle />

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex items-center gap-1.5 rounded-[var(--radius-input)] p-1 pr-1.5 transition duration-150 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account menu"
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-primary font-mono text-xs font-semibold text-on-primary">
              {initials(user?.displayName)}
            </span>
            <ChevronDown className="hidden size-3.5 text-text-muted sm:block" strokeWidth={1.75} />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="glass-strong absolute right-0 top-12 z-20 w-56 rounded-[var(--radius-card)] border border-border p-1.5 shadow-card animate-fade-in">
                <div className="mb-1.5 border-b border-border px-3 py-2.5">
                  <p className="truncate text-sm font-medium text-text">{user?.displayName ?? 'User'}</p>
                  <p className="truncate text-xs text-text-muted">{user?.email}</p>
                </div>
                <Link
                  to="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-text transition duration-150 hover:bg-surface-2"
                >
                  <SettingsIcon className="size-4" strokeWidth={1.75} /> Settings
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-danger transition duration-150 hover:bg-danger/10"
                >
                  <LogOut className="size-4" strokeWidth={1.75} /> Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default PageHeader;
