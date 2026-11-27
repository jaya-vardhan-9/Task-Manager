import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../ui/dialog';
import { Button, Input, Textarea, selectClass } from '../ui';
import { Plus } from 'lucide-react';
import api from '../../api/axios';
import type { CreateTaskRequest, Project } from '../../types';
import { useToast } from '../Toast';
import { checkTitleEasterEgg, recordTaskCreated } from '../../lib/easter-eggs';
import { cn, todayISODate } from '../../lib/utils';

interface CreateTaskDialogProps {
  size?: 'sm' | 'md' | 'lg';
  /** Hide the built-in trigger button and drive the dialog externally. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}

export const CreateTaskDialog = ({
  size = 'md',
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}: CreateTaskDialogProps) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<string>('MEDIUM');
  const [projectId, setProjectId] = useState<number | undefined>(undefined);
  const [dueDate, setDueDate] = useState('');

  const queryClient = useQueryClient();
  const toast = useToast();

  const projectsQuery = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const { data } = await api.get<Project[]>('/projects');
      return data;
    },
  });

  const mutation = useMutation({
    mutationFn: (req: CreateTaskRequest) => api.post('/tasks', req),
    onSuccess: (_data, variables) => {
      setOpen(false);
      setTitle('');
      setDescription('');
      setPriority('MEDIUM');
      setProjectId(undefined);
      setDueDate('');
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });

      // Easter eggs! 🎉
      // 1. Check title triggers
      const titleEgg = checkTitleEasterEgg(variables.title);
      if (titleEgg) {
        setTimeout(() => toast.show(titleEgg.emoji, titleEgg.message), 400);
      }

      // 2. Check milestones (1st task, 10th, 25th, 50th, 100th…)
      const milestone = recordTaskCreated();
      if (milestone) {
        // Show milestone after the title egg (or immediately if no title egg)
        setTimeout(
          () => toast.show(milestone.emoji, milestone.message),
          titleEgg ? 2000 : 400,
        );
      }
    },
  });

  const today = todayISODate();
  const dueDateError = dueDate && dueDate < today ? "Due date can't be in the past" : undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || dueDateError) return;

    mutation.mutate({
      title: title.trim(),
      description: description.trim() || undefined,
      priority: priority as any,
      projectId,
      dueDate: dueDate || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogTrigger asChild>
          <Button size={size}>
            <Plus className="w-4 h-4" />
            New task
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create task</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Title"
            placeholder="Task title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />

          <Textarea
            label="Description"
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
          />

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-medium leading-none text-text">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className={cn(selectClass)}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            <Input
              label="Due date"
              type="date"
              value={dueDate}
              min={today}
              onChange={(e) => setDueDate(e.target.value)}
              error={dueDateError}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[13px] font-medium leading-none text-text">
              Project
            </label>
            <select
              value={projectId ?? ''}
              onChange={(e) =>
                setProjectId(e.target.value ? Number(e.target.value) : undefined)
              }
              className={cn(selectClass)}
            >
              <option value="">No project</option>
              {projectsQuery.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || Boolean(dueDateError)}>
              {mutation.isPending ? 'Creating…' : 'Create'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
