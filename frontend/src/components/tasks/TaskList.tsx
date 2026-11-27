import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  FolderKanban,
  Tag,
  CheckCircle2,
  Circle,
  AlertCircle,
  Trash2,
  MoreHorizontal,
  Edit,
} from 'lucide-react';
import type { Task, TaskQuery, TaskStatus, Priority } from '../../types';
import { formatDate } from '../../lib/utils';
import { useToast } from '../Toast';
import { getCompletionMessage } from '../../lib/easter-eggs';
import api from '../../api/axios';
import { Card, Badge } from '../ui';

const statusConfig: Record<
  TaskStatus,
  { badge: 'primary' | 'success' | 'warning' | 'danger' | 'muted'; label: string }
> = {
  TODO: { badge: 'muted', label: 'To do' },
  IN_PROGRESS: { badge: 'warning', label: 'In progress' },
  DONE: { badge: 'success', label: 'Done' },
};

// Priority reads as intensity of green (low -> high), not a rainbow of hues.
// Red is reserved for URGENT only — the one true "danger" level.
const priorityConfig: Record<
  Priority,
  { badge: 'info' | 'success' | 'warning' | 'danger'; label: string }
> = {
  LOW: { badge: 'info', label: 'Low' },
  MEDIUM: { badge: 'warning', label: 'Medium' },
  HIGH: { badge: 'success', label: 'High' },
  URGENT: { badge: 'danger', label: 'Urgent' },
};

interface TaskListProps {
  tasks: Task[];
  isLoading: boolean;
  error?: unknown;
  query: TaskQuery;
  onQueryChange: (query: TaskQuery) => void;
}

export const TaskList = ({ tasks, isLoading, error, query }: TaskListProps) => {
  const queryClient = useQueryClient();
  const toast = useToast();

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: TaskStatus }) =>
      api.patch(`/tasks/${id}`, { status }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });

      if (variables.status === 'DONE') {
        const msg = getCompletionMessage();
        if (msg) {
          setTimeout(() => toast.show(msg.emoji, msg.message), 300);
        }
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/tasks/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });

  const toggleStatus = (task: Task) => {
    const next: TaskStatus = task.status === 'DONE' ? 'TODO' : 'DONE';
    statusMutation.mutate({ id: task.id, status: next });
  };

  const handleDelete = (id: number) => {
    deleteMutation.mutate(id);
  };

  if (isLoading) {
    return (
      <Card className="h-[640px] flex flex-col items-center justify-center pt-12">
        <div className="space-y-3 w-full max-w-xs">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-10 bg-surface-2 rounded-[var(--radius-input)] animate-pulse" />
          ))}
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <AlertCircle className="w-10 h-10 text-danger mx-auto mb-3" />
        <p className="text-sm text-text-muted">Failed to load tasks. Please try again.</p>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-16 h-16 rounded-full bg-surface-2 flex items-center justify-center mb-4 border border-border">
          <CheckCircle2 className="w-7 h-7 text-text-muted" />
        </div>
        <h3 className="text-sm font-semibold text-text mb-1">
          {query.status === 'DONE' || query.q ? 'No tasks found' : 'All clear!'}
        </h3>
        <p className="text-xs text-text-muted">
          {query.status || query.priority || query.q
            ? 'Try adjusting your filters'
            : 'Create your first task to get started'}
        </p>
      </div>
    );
  }

  return (
    <Card className="divide-y divide-border">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          onToggleStatus={toggleStatus}
          onDelete={handleDelete}
        />
      ))}
    </Card>
  );
};

interface TaskRowProps {
  task: Task;
  onToggleStatus: (task: Task) => void;
  onDelete: (id: number) => void;
}

const TaskRow = ({ task, onToggleStatus, onDelete }: TaskRowProps) => {
  const [actionsOpen, setActionsOpen] = useState(false);
  const sc = statusConfig[task.status];
  const pc = priorityConfig[task.priority];
  const isDone = task.status === 'DONE';
  const isOverdue = Boolean(task.dueDate && !isDone && new Date(task.dueDate) < new Date());

  return (
    <div className="px-5 py-4 flex items-center justify-between group hover:bg-surface-2 transition-colors">
      {/* Left: status toggle */}
      <button
        onClick={() => onToggleStatus(task)}
        className="relative flex-shrink-0 w-5 h-5 rounded-full border-2 border-surface transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        title={isDone ? 'Mark as to-do' : 'Mark as done'}
        aria-checked={isDone}
      >
        {isDone ? (
          <div className="absolute inset-0 rounded-full bg-primary flex items-center justify-center shadow-lg shadow-primary/40">
            <CheckCircle2 className="w-2.5 h-2.5 text-white" />
          </div>
        ) : task.status === 'IN_PROGRESS' ? (
          <div className="absolute inset-0 rounded-full bg-warning/20 flex items-center justify-center">
            <CheckCircle2 className="w-3 h-3 text-warning" />
          </div>
        ) : null}
      </button>

      {/* Center: content */}
      <div className="flex-1 min-w-0 mx-4">
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <span
            className={`text-sm font-medium leading-none transition-colors ${
              isDone ? 'line-through text-text-muted' : 'text-text'
            }`}
          >
            {task.title}
          </span>
          {!isDone && <Badge variant={sc.badge}>{sc.label}</Badge>}
          <Badge variant={pc.badge}>{pc.label}</Badge>
          {task.projectName && (
            <span className="text-[10px] font-medium text-text-muted px-1.5 py-0.5 rounded-[var(--radius-pill)] border border-border bg-surface-2 flex items-center gap-1">
              <FolderKanban className="w-2.5 h-2.5 text-text-muted" />
              {task.projectName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 mt-1.5 text-xs text-text-muted flex-wrap">
          {task.dueDate && (
            <span
              className={`flex items-center gap-1 font-medium ${
                isOverdue ? 'text-danger' : 'text-text-muted'
              }`}
            >
              <Calendar className={`w-3 h-3 ${isOverdue ? 'text-danger' : 'text-text-muted'}`} />
              {isOverdue ? 'Overdue' : 'Due'} {formatDate(task.dueDate)}
            </span>
          )}
          {task.tags.length > 0 && (
            <span className="flex items-center gap-1">
              <Tag className="w-3 h-3" />
              {task.tags.slice(0, 3).join(', ')}
            </span>
          )}
        </div>
      </div>

      {/* Right: actions (hover-revealed) */}
      <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <div className="relative inline-block">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setActionsOpen((o) => !o);
            }}
            className="p-1.5 rounded-[var(--radius-input)] text-text-muted hover:text-text hover:bg-surface transition-colors"
            title="Actions"
            aria-label="Task actions"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {actionsOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setActionsOpen(false)}
              />
              <div className="glass-strong absolute right-0 top-10 z-20 w-48 border border-border rounded-[var(--radius-input)] shadow-card p-1.5 animate-fade-in">
                <button
                  onClick={() => {
                    onToggleStatus(task);
                    setActionsOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs text-text hover:bg-surface-2 hover:text-text transition-colors flex items-center gap-2"
                >
                  {isDone ? (
                    <>
                      <Circle className="w-4 h-4 flex-shrink-0" />
                      Mark as to-do
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                      Mark as done
                    </>
                  )}
                </button>
                <button
                  onClick={() => setActionsOpen(false)}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs text-text hover:bg-surface-2 hover:text-text transition-colors flex items-center gap-2"
                >
                  <Edit className="w-4 h-4 flex-shrink-0" /> Edit
                </button>
                <button
                  onClick={() => {
                    onDelete(task.id);
                    setActionsOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs text-danger hover:bg-danger/5 hover:text-danger transition-colors flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4 flex-shrink-0" /> Move to trash
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default TaskList;
