import React from 'react';
import { cn } from '../../lib/utils';
import { Card } from './Card';

type StatVariant = 'primary' | 'success' | 'warning' | 'danger' | 'muted';

interface StatCardProps {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  variant?: StatVariant;
  hint?: string;
  onClick?: () => void;
  className?: string;
}

/* Minimal palette: every tile is the same neutral glass tone. The variant only
 * tints the icon itself and a hairline accent bar, so the dominant colors
 * stay black / white / accent — status colors read as small functional cues. */
const variantConfig: Record<StatVariant, { icon: string; bar: string; varName: string }> = {
  primary: { icon: 'text-primary', bar: 'bg-primary', varName: '--primary' },
  warning: { icon: 'text-warning', bar: 'bg-warning', varName: '--warning' },
  success: { icon: 'text-success', bar: 'bg-success', varName: '--success' },
  danger: { icon: 'text-danger', bar: 'bg-danger', varName: '--danger' },
  muted: { icon: 'text-text-muted', bar: 'bg-text-muted', varName: '--text-muted' },
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon,
  variant = 'primary',
  hint,
  onClick,
  className,
}) => {
  const tone = variantConfig[variant];
  return (
    <Card
      hoverable
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn('overflow-hidden p-4', onClick && 'cursor-pointer', className)}
    >
      <span className={cn('absolute left-0 top-0 h-full w-[3px]', tone.bar)} />
      <div className="relative flex size-11 items-center justify-center rounded-[var(--radius-input)] border border-border bg-surface-2">
        <span className={tone.icon}>{icon}</span>
      </div>
      <p className="relative mt-4 font-mono text-[11px] uppercase tracking-wider text-text-muted">{title}</p>
      <p
        className="relative mt-1 font-mono text-[30px] font-semibold leading-none tabular-nums text-text"
        style={{ textShadow: `0 0 16px color-mix(in srgb, var(${tone.varName}) 45%, transparent)` }}
      >
        {value}
      </p>
      {hint && <p className="relative mt-2 text-xs text-text-muted">{hint}</p>}
    </Card>
  );
};
