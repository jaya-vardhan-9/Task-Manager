import { useState } from 'react';
import { useQueries, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Plus, FolderKanban, Trash2 } from 'lucide-react';
import api from '../api/axios';
import type { Project, TaskPage } from '../types';
import { CreateProjectDialog } from '../components/projects/CreateProjectDialog';
import { Card, EmptyState, Skeleton, Button } from '../components/ui';

export const Projects = () => {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const projectsQuery = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const { data } = await api.get<Project[]>('/projects');
      return data;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/projects/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const handleDelete = (id: number) => {
    if (
      window.confirm('Delete this project? Tasks will be kept but unassigned.')
    ) {
      deleteMutation.mutate(id);
    }
  };

  const projects = projectsQuery.data ?? [];

  // One lightweight "done count" query per project (size=1 — we only need totalElements).
  // Must run unconditionally (before any early return) to satisfy the rules of hooks.
  const doneCountQueries = useQueries({
    queries: projects.map((project) => ({
      queryKey: ['projects', project.id, 'doneCount'],
      queryFn: async () => {
        const { data } = await api.get<TaskPage>(
          `/tasks?projectId=${project.id}&status=DONE&size=1`,
        );
        return data.totalElements;
      },
      staleTime: 30_000,
    })),
  });

  if (projectsQuery.isPending) {
    return (
      <div className="bg-surface border border-border rounded-[16px] shadow-card h-[520px] flex flex-col items-center justify-center pt-12">
        <div className="space-y-3 w-full max-w-xs">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-muted">Organize tasks into projects</p>
        <Button
          onClick={() => setShowCreateDialog(true)}
          size="sm"
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          New project
        </Button>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="w-6 h-6 text-text-muted" />}
          title="No projects yet"
          description="Create a project to group related tasks."
          action={{
            label: 'Create project',
            onClick: () => setShowCreateDialog(true),
            variant: 'primary',
          }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {projects.map((project, i) => {
            const total = project.taskCount ?? 0;
            const done = doneCountQueries[i]?.data ?? 0;
            const pct = total === 0 ? 0 : Math.round((done / total) * 100);
            return (
              <Card
                key={project.id}
                hoverable
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/tasks?projectId=${project.id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/tasks?projectId=${project.id}`);
                  }
                }}
                className="group flex flex-col h-full cursor-pointer"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-10 h-10 rounded-[var(--radius-input)] flex items-center justify-center shadow-sm"
                      style={{
                        backgroundColor:
                          `${project.color ?? '#00FF66'}18`,
                        color: project.color ?? '#00FF66',
                      }}
                    >
                      <FolderKanban
                        className="w-5 h-5"
                        style={{ color: project.color ?? '#00FF66' }}
                      />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-text leading-none">
                        {project.name}
                      </h3>
                      <p className="text-[10px] text-text-muted leading-none">
                        {total} {total === 1 ? 'task' : 'tasks'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(project.id);
                      }}
                      className="p-1.5 rounded-[var(--radius-input)] text-text-muted hover:text-danger hover:bg-danger/5 transition-colors"
                      title="Delete"
                      aria-label="Delete project"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="mt-auto pt-3 border-t border-border">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-medium text-text-muted">
                      {total === 0 ? 'No tasks yet' : `${done} of ${total} done`}
                    </span>
                    <span className="text-[10px] font-medium text-text tabular-nums">
                      {pct}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <CreateProjectDialog
        open={showCreateDialog}
        onOpenChange={(open) => setShowCreateDialog(open)}
      />
    </div>
  );
};

export default Projects;
