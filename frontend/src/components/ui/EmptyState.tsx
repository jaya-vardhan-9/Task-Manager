import React from 'react';
import { cn } from '../../lib/utils';
import { Button } from './button';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'ghost' | 'outline' | 'secondary' | 'danger';
  };
  footer?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  footer,
  compact = false,
  className,
}) => {
  return (
    <div
      className={cn(
        'flex w-full flex-col items-center justify-center text-center',
        compact ? 'px-4 py-8' : 'px-4 py-16',
        className,
      )}
    >
      <div className="mb-4 flex size-14 items-center justify-center rounded-[var(--radius-card)] border border-border bg-surface-2 text-text-muted">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-text">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-sm leading-relaxed text-text-muted">{description}</p>
      )}
      {action && (
        <Button
          variant={action.variant ?? 'primary'}
          size="md"
          onClick={action.onClick}
          className="mt-4"
        >
          {action.label}
        </Button>
      )}
      {footer && <div className="mt-4">{footer}</div>}
    </div>
  );
};
