import React from 'react';
import { cn } from '../../lib/utils';

interface PasswordStrengthMeterProps {
  value: string;
}

const segmentColors = ['bg-danger', 'bg-warning', 'bg-primary', 'bg-success'];
const labels = ['Too short', 'Weak', 'Fair', 'Strong'];

export const scorePassword = (value: string): number => {
  if (!value) return 0;
  let score = 1;
  if (value.length >= 8) score = 2;
  if (value.length >= 10 && /[a-z]/.test(value) && /[A-Z]/.test(value)) score = 3;
  if (value.length >= 12 && /[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value)) score = 4;
  return score;
};

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({ value }) => {
  const score = scorePassword(value);
  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-medium text-text">Password strength</span>
        <span className={cn('text-[13px] font-medium tabular-nums', value ? 'text-text' : 'text-text-muted')}>
          {value ? labels[score - 1] : '—'}
        </span>
      </div>
      <div
        className="flex gap-1"
        role="meter"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={score}
      >
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className={cn(
              'h-1.5 flex-1 rounded-[var(--radius-pill)] transition-colors duration-150',
              index < score ? segmentColors[index] : 'bg-surface-2',
            )}
          />
        ))}
      </div>
    </div>
  );
};
