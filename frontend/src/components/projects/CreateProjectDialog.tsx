import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button, Input } from '../ui';
import { Check } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  Project,
  CreateProjectRequest,
  UpdateProjectRequest,
} from '../../types';
import api from '../../api/axios';

interface CreateProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: Project | null;
}

const COLORS = [
  { value: '#0d9488', label: 'Teal' },
  { value: '#2563eb', label: 'Blue' },
  { value: '#7c3aed', label: 'Violet' },
  { value: '#059669', label: 'Green' },
  { value: '#d97706', label: 'Amber' },
  { value: '#dc2626', label: 'Red' },
  { value: '#525252', label: 'Gray' },
];

export const CreateProjectDialog = ({
  open,
  onOpenChange,
  initialData,
}: CreateProjectDialogProps) => {
  const [name, setName] = useState(initialData?.name ?? '');
  const [color, setColor] = useState(initialData?.color ?? '#0d9488');
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: (req: CreateProjectRequest) => api.post('/projects', req),
    onSuccess: () => {
      onOpenChange(false);
      setName('');
      setColor('#0d9488');
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (req: UpdateProjectRequest & { id: number }) =>
      api.patch(`/projects/${req.id}`, req),
    onSuccess: () => {
      onOpenChange(false);
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const isPending = initialData
    ? updateMutation.isPending
    : createMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (initialData) {
      updateMutation.mutate({ id: initialData.id, name: name.trim(), color });
    } else {
      createMutation.mutate({ name: name.trim(), color });
    }
  };

  useEffect(() => {
    if (open && initialData) {
      setName(initialData.name);
      setColor(initialData.color);
    }
    if (open && !initialData) {
      setName('');
      setColor('#0d9488');
    }
  }, [open, initialData]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {initialData ? 'Edit project' : 'New project'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Name"
            placeholder="Project name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            required
          />

          <div className="flex flex-col gap-2">
            <label className="text-[13px] font-medium leading-none text-text">
              Color
            </label>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  className={`flex w-8 h-8 items-center justify-center rounded-full transition duration-150 ${
                    color === c.value
                      ? 'ring-2 ring-offset-2 ring-offset-surface ring-text'
                      : 'hover:scale-110'
                  }`}
                  style={{ backgroundColor: c.value }}
                  title={c.label}
                  aria-label={c.label}
                >
                  {color === c.value && <Check className="w-4 h-4 text-white" strokeWidth={2.5} />}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
