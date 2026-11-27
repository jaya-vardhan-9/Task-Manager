import React from 'react';
import { cn } from '../../lib/utils';

const variantStyles = {
  primary: 'btn-primary border-0',
  secondary: 'border border-border bg-surface-2 text-text hover:border-text-muted/50',
  ghost: 'border-0 bg-transparent text-text-muted hover:bg-surface-2 hover:text-text',
  outline: 'border border-border bg-transparent text-text hover:bg-surface-2',
  danger: 'border border-danger bg-transparent text-danger hover:bg-danger/10',
};

const sizeStyles = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-10 px-4 text-sm',
  lg: 'h-10 px-5 text-sm',
  icon: 'size-10 p-0',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variantStyles;
  size?: keyof typeof sizeStyles;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-input)] font-semibold whitespace-nowrap',
          'transition duration-150 ease-out',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          'disabled:pointer-events-none disabled:opacity-50',
          variantStyles[variant],
          sizeStyles[size],
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button };
