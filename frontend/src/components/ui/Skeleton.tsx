import React from 'react';
import { cn } from '../../lib/utils';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className, ...props }) => {
  return (
    <div
      {...props}
      className={cn('animate-pulse rounded-[var(--radius-input)] bg-surface-2', className)}
    />
  );
};
