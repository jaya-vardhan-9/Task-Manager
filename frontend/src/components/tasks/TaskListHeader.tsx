import { useState } from 'react';
import { Download, SlidersHorizontal, ChevronDown } from 'lucide-react';
import type { TaskQuery, Priority, TaskStatus } from '../../types';
import api from '../../api/axios';
import { useToast } from '../Toast';

interface TaskListHeaderProps {
  query: TaskQuery;
  onQueryChange: (query: TaskQuery) => void;
  total: number;
}

const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'URGENT', label: 'Urgent' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
];

const STATUS_FILTERS: { value: TaskStatus | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'TODO', label: 'Active' },
  { value: 'DONE', label: 'Done' },
];

export const TaskListHeader = ({
  query,
  onQueryChange,
  total,
}: TaskListHeaderProps) => {
  const [showSort, setShowSort] = useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  const handleExport = async () => {
    setExporting(true);
    try {
      const { data } = await api.get('/tasks/export.csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([data], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `tasks-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.show('📄', 'Tasks exported');
    } catch {
      toast.show('⚠️', 'Export failed. Try again.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <span
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-primary"
            aria-hidden
          >
            &gt;
          </span>
          <input
            type="text"
            placeholder="search_tasks"
            value={query.q ?? ''}
            onChange={(e) =>
              onQueryChange({ ...query, q: e.target.value || undefined, page: 0 })
            }
            className="w-full h-10 pl-7 pr-3 rounded-[var(--radius-input)] border border-border bg-surface-2 text-text placeholder:text-text-muted font-mono text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all duration-150"
          />
        </div>

        {/* Sort + export */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-1.5 h-10 px-3 rounded-[var(--radius-input)] border border-border bg-surface-2 text-xs font-medium text-text hover:bg-surface transition-colors disabled:opacity-50"
            title="Export all tasks as CSV"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Exporting…' : 'Export'}
          </button>
          <div className="relative">
            <button
              onClick={() => setShowSort((s) => !s)}
              className="flex items-center gap-1.5 h-10 px-3 rounded-[var(--radius-input)] border border-border bg-surface-2 text-xs font-medium text-text hover:bg-surface transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Sort
              <ChevronDown className="w-3 h-3 text-text-muted" />
            </button>
            {showSort && (
              <div className="glass-strong absolute right-0 top-11 z-10 w-40 border border-border rounded-[var(--radius-input)] shadow-card p-1 animate-fade-in">
                {[
                  { label: 'Newest first', value: 'createdAt,desc' },
                  { label: 'Oldest first', value: 'createdAt,asc' },
                  { label: 'Due date', value: 'dueDate,asc' },
                  { label: 'Priority', value: 'priority,desc' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => {
                      onQueryChange({ ...query, sort: opt.value });
                      setShowSort(false);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-text hover:bg-surface-2 transition-colors"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <span className="text-[11px] text-text-muted font-mono tabular-nums whitespace-nowrap">
            {total} {total === 1 ? 'task' : 'tasks'}
          </span>
        </div>
      </div>

      {/* Filter chips */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {STATUS_FILTERS.map((f) => {
          const active = (query.status ?? '') === f.value;
          return (
            <button
              key={f.value}
              onClick={() =>
                onQueryChange({
                  ...query,
                  status: (f.value as TaskStatus) || undefined,
                  page: 0,
                })
              }
              className={`h-8 px-3 rounded-[var(--radius-pill)] text-xs font-medium transition-all duration-150 border ${
                active
                  ? 'bg-primary/10 text-primary border-primary/30'
                  : 'text-text-muted border-border hover:bg-surface-2 hover:text-text'
              }`}
            >
              {f.label}
            </button>
          );
        })}
        <button
          onClick={() =>
            onQueryChange({ ...query, overdue: query.overdue ? undefined : true, page: 0 })
          }
          className={`h-8 px-3 rounded-[var(--radius-pill)] text-xs font-medium transition-all duration-150 border ${
            query.overdue
              ? 'bg-danger/10 text-danger border-danger/30'
              : 'text-text-muted border-border hover:bg-surface-2 hover:text-text'
          }`}
        >
          Overdue
        </button>

        <div className="w-px h-5 bg-border mx-1" />

        <select
          value={query.priority ?? ''}
          onChange={(e) =>
            onQueryChange({
              ...query,
              priority: (e.target.value as Priority) || undefined,
              page: 0,
            })
          }
          className="h-8 px-2 rounded-[var(--radius-pill)] border border-border bg-surface-2 text-xs text-text-muted focus:outline-none focus:ring-2 focus:ring-primary transition-colors"
          aria-label="Filter by priority"
        >
          <option value="">Any priority</option>
          {PRIORITIES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
