import React from 'react';
import { cn } from '../../lib/utils';

const variantStyles = {
  default: 'bg-surface-2 text-text-muted border border-border',
  primary: 'bg-primary/10 text-primary border border-primary/25',
  accent: 'bg-accent/10 text-accent border border-accent/25',
  success: 'bg-success/10 text-success border border-success/25',
  warning: 'bg-warning/10 text-warning border border-warning/25',
  danger: 'bg-danger/10 text-danger border border-danger/25',
  info: 'bg-info/10 text-info border border-info/25',
  muted: 'bg-surface-2 text-text-muted border border-border',
};

interface BadgeProps {
  children: React.ReactNode;
  variant?: keyof typeof variantStyles;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'default', className }) => {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[var(--radius-pill)] px-2.5 py-0.5 text-xs font-medium tabular-nums',
        variantStyles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
};
