import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Trash2, Inbox, FileX } from 'lucide-react';
import api from '../api/axios';
import type { Task, TaskPage } from '../types';
import { Card, EmptyState, Skeleton, Button, ConfirmDialog } from '../components/ui';

export const Trash = () => {
  const queryClient = useQueryClient();
  const [emptyTrashOpen, setEmptyTrashOpen] = useState(false);
  const [taskPendingDelete, setTaskPendingDelete] = useState<Task | null>(null);

  const trashQuery = useQuery({
    queryKey: ['trash'],
    queryFn: async () => {
      const { data } = await api.get<TaskPage>('/tasks/trash?page=0&size=50');
      return data;
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (id: number) => api.post(`/tasks/${id}/restore`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trash'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });

  const purgeMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/tasks/${id}/purge`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trash'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });

  const trashedTasks: Task[] = trashQuery.data?.content ?? [];

  if (trashQuery.isPending) {
    return (
      <div className="bg-surface border border-border rounded-[16px] shadow-card h-[520px] flex flex-col items-center justify-center pt-12">
        <div className="space-y-3 w-full max-w-xs">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-muted">
          {trashedTasks.length} {trashedTasks.length === 1 ? 'item' : 'items'} in trash
        </p>
        {trashedTasks.length > 0 && (
          <Button variant="danger" size="sm" onClick={() => setEmptyTrashOpen(true)}>
            Empty trash
          </Button>
        )}
      </div>

      {trashedTasks.length === 0 ? (
        <EmptyState
          icon={<Inbox className="w-6 h-6 text-text-muted" />}
          title="Trash is empty"
          description="Deleted tasks appear here."
        />
      ) : (
        <Card className="divide-y divide-border">
          {trashedTasks.map((task) => (
            <div
              key={task.id}
              className="px-5 py-4 flex items-center justify-between group hover:bg-surface-2 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FileX className="w-4 h-4 text-text-muted shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text truncate leading-none">
                    {task.title}
                  </p>
                  <p className="text-[10px] text-text-muted leading-none">
                    Deleted{' '}
                    {task.deletedAt
                      ? new Date(task.deletedAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })
                      : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => restoreMutation.mutate(task.id)}
                  disabled={restoreMutation.isPending}
                  className="p-1.5 rounded-[var(--radius-input)] text-text-muted hover:text-primary hover:bg-primary/5 transition-colors"
                  title="Restore"
                  aria-label="Restore task"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setTaskPendingDelete(task)}
                  disabled={purgeMutation.isPending}
                  className="p-1.5 rounded-[var(--radius-input)] text-text-muted hover:text-danger hover:bg-danger/5 transition-colors"
                  title="Delete permanently"
                  aria-label="Delete permanently"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </Card>
      )}

      <ConfirmDialog
        open={emptyTrashOpen}
        onOpenChange={setEmptyTrashOpen}
        title="Empty trash"
        description="Permanently delete all trashed tasks? This cannot be undone."
        confirmLabel="Empty trash"
        pending={purgeMutation.isPending}
        onConfirm={() => {
          trashedTasks.forEach((t) => purgeMutation.mutate(t.id));
          setEmptyTrashOpen(false);
        }}
      />

      <ConfirmDialog
        open={taskPendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setTaskPendingDelete(null);
        }}
        title="Delete task"
        description="Permanently delete this task? This cannot be undone."
        confirmLabel="Delete forever"
        pending={purgeMutation.isPending}
        onConfirm={() => {
          if (taskPendingDelete) purgeMutation.mutate(taskPendingDelete.id);
          setTaskPendingDelete(null);
        }}
      />
    </div>
  );
};

export default Trash;
