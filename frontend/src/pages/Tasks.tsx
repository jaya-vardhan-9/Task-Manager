import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import api from '../api/axios';
import type { Project, TaskPage, TaskQuery, TaskStatus } from '../types';
import { TaskList } from '../components/tasks/TaskList';
import { TaskListHeader } from '../components/tasks/TaskListHeader';
import { CreateTaskDialog } from '../components/tasks/CreateTaskDialog';
import { EmptyState, Skeleton } from '../components/ui';

/** Builds a TaskQuery from the current URL's search params, keeping sensible defaults. */
function queryFromSearch(search: string): TaskQuery {
  const params = new URLSearchParams(search);
  const status = params.get('status');
  const q = params.get('q');
  const projectId = params.get('projectId');
  const overdue = params.get('overdue');
  return {
    page: 0,
    size: 20,
    sort: 'createdAt,desc',
    ...(status ? { status: status as TaskStatus } : {}),
    ...(q ? { q } : {}),
    ...(projectId ? { projectId: Number(projectId) } : {}),
    ...(overdue === 'true' ? { overdue: true } : {}),
  };
}

export const Tasks = () => {
  const location = useLocation();
  const [query, setQuery] = useState<TaskQuery>(() => queryFromSearch(location.search));
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);

  // Re-sync filters whenever the URL's query string changes (e.g. header search,
  // or navigating in from a stat card / project card), without clobbering filters
  // the user picks locally via the toolbar in between URL changes.
  useEffect(() => {
    setQuery(queryFromSearch(location.search));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  const projectsQuery = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const { data } = await api.get<Project[]>('/projects');
      return data;
    },
  });
  const activeProject = projectsQuery.data?.find((p) => p.id === query.projectId);

  const tasksQuery = useQuery({
    queryKey: ['tasks', query],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (query.q) params.append('q', query.q);
      if (query.status) params.append('status', query.status);
      if (query.priority) params.append('priority', query.priority);
      if (query.projectId !== undefined) params.append('projectId', String(query.projectId));
      if (query.tag) params.append('tag', query.tag);
      if (query.overdue !== undefined) params.append('overdue', String(query.overdue));
      if (query.dueBefore) params.append('dueBefore', query.dueBefore);
      if (query.dueAfter) params.append('dueAfter', query.dueAfter);
      if (query.includeTrash !== undefined)
        params.append('includeTrash', String(query.includeTrash));
      if (query.page !== undefined) params.append('page', String(query.page));
      if (query.size !== undefined) params.append('size', String(query.size));
      if (query.sort) params.append('sort', query.sort);

      const { data } = await api.get<TaskPage>(`/tasks?${params.toString()}`);
      return data;
    },
  });

  const page = tasksQuery.data;
  const totalPages = page?.totalPages ?? 0;
  const currentPage = query.page ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-muted">Manage your work</p>
        <CreateTaskDialog />
      </div>

      <TaskListHeader
        query={query}
        onQueryChange={setQuery}
        total={page?.totalElements ?? 0}
      />

      {activeProject && (
        <div className="flex items-center gap-1.5 -mt-3">
          <span className="inline-flex items-center gap-1.5 h-7 pl-3 pr-1.5 rounded-[var(--radius-pill)] bg-primary/10 text-primary text-xs font-medium border border-primary/20">
            Project: {activeProject.name}
            <button
              type="button"
              onClick={() => setQuery((q) => ({ ...q, projectId: undefined, page: 0 }))}
              className="flex size-4 items-center justify-center rounded-full hover:bg-primary/20 transition-colors"
              aria-label="Clear project filter"
            >
              <X className="size-3" strokeWidth={2} />
            </button>
          </span>
        </div>
      )}

      {tasksQuery.isPending ? (
        <div className="bg-surface border border-border rounded-[16px] shadow-card h-[640px] flex flex-col items-center justify-center pt-12">
          <div className="space-y-3 w-full max-w-xs">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        </div>
      ) : page?.content?.length === 0 ? (
        <EmptyState
          icon={<Plus className="w-6 h-6 text-text-muted" />}
          title="No tasks found"
          description={
            query.status || query.priority || query.q
              ? 'Try adjusting your filters'
              : "You're all caught up. Create your first task to get started."
          }
          action={{
            label: 'Create task',
            onClick: () => setQuickCreateOpen(true),
            variant: 'primary',
          }}
        />
      ) : (
        <TaskList
          tasks={page?.content ?? []}
          isLoading={tasksQuery.isLoading}
          error={tasksQuery.error}
          query={query}
          onQueryChange={setQuery}
        />
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            onClick={() => setQuery({ ...query, page: currentPage - 1 })}
            disabled={currentPage === 0}
            className="p-2 rounded-[var(--radius-input)] text-text-muted hover:bg-surface-2 hover:text-text disabled:opacity-30 disabled:pointer-events-none transition-colors"
            aria-label="Previous page"
          >
            <span className="w-4 h-4">‹</span>
          </button>
          <span className="text-xs font-medium text-text tabular-nums">
            {currentPage + 1} / {totalPages}
          </span>
          <button
            onClick={() => setQuery({ ...query, page: currentPage + 1 })}
            disabled={currentPage >= totalPages - 1}
            className="p-2 rounded-[var(--radius-input)] text-text-muted hover:bg-surface-2 hover:text-text disabled:opacity-30 disabled:pointer-events-none transition-colors"
            aria-label="Next page"
          >
            <span className="w-4 h-4">›</span>
          </button>
        </div>
      )}

      <CreateTaskDialog hideTrigger open={quickCreateOpen} onOpenChange={setQuickCreateOpen} />
    </div>
  );
};

export default Tasks;
