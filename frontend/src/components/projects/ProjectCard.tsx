import { Edit, Trash2, FolderKanban } from 'lucide-react';
import type { Project } from '../../types';

interface ProjectCardProps {
  project: Project;
  onEdit: () => void;
  onDelete: () => void;
}

export const ProjectCard = ({ project, onEdit, onDelete }: ProjectCardProps) => {
  return (
    <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl p-4 hover:border-surface-300 dark:hover:border-surface-700 transition-colors group">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: `${project.color ?? '#0d9488'}18` }}
          >
            <FolderKanban
              className="w-5 h-5"
              style={{ color: project.color ?? '#0d9488' }}
            />
          </div>
          <div>
            <h3 className="text-sm font-medium text-surface-900 dark:text-surface-100">
              {project.name}
            </h3>
            <p className="text-xs text-surface-500 dark:text-surface-400 mt-0.5">
              {project.taskCount ?? 0}{' '}
              {project.taskCount === 1 ? 'task' : 'tasks'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={onEdit}
            className="p-1.5 rounded-md text-surface-400 hover:text-surface-700 hover:bg-surface-100 dark:hover:text-surface-200 dark:hover:bg-surface-800 transition-colors"
            title="Edit"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 rounded-md text-surface-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
            title="Delete"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
