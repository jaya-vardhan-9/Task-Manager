import React from 'react';
import { cn } from '../../lib/utils';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  hoverable = false,
  ...props
}) => {
  return (
    <div
      {...props}
      className={cn(
        'glass relative w-full rounded-[var(--radius-card)] border border-border shadow-card',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        hoverable && 'card-lift',
        className,
      )}
    >
      {children}
    </div>
  );
};
