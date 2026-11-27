import React, { useId } from 'react';
import { AlertCircle, Check, Eye, EyeOff } from 'lucide-react';
import { cn } from '../../lib/utils';

const fieldClass =
  'h-11 w-full rounded-[var(--radius-input)] border border-border bg-surface-2 px-3 text-sm text-text placeholder:text-text-muted transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: React.ReactNode;
  error?: React.ReactNode;
  success?: React.ReactNode;
  helper?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  success,
  helper,
  className,
  id,
  ...props
}) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-2">
      {label && (
        <label htmlFor={inputId} className="text-[13px] font-medium leading-none text-text">
          {label}
        </label>
      )}
      <input
        id={inputId}
        {...props}
        className={cn(fieldClass, Boolean(error) && 'border-danger', className)}
        aria-invalid={error ? true : undefined}
      />
      <FieldMessage error={error} success={success} helper={helper} />
    </div>
  );
};

interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'type'> {
  label?: React.ReactNode;
  error?: React.ReactNode;
  success?: React.ReactNode;
  helper?: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  label,
  error,
  success,
  helper,
  value,
  onChange,
  className,
  id,
  ...props
}) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [visible, setVisible] = React.useState(false);

  return (
    <div className="flex flex-col gap-2">
      {label && (
        <label htmlFor={inputId} className="text-[13px] font-medium leading-none text-text">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={inputId}
          {...props}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={cn(fieldClass, 'pr-11', Boolean(error) && 'border-danger', className)}
          aria-invalid={error ? true : undefined}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-text-muted transition duration-150 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff className="size-[18px]" strokeWidth={1.75} /> : <Eye className="size-[18px]" strokeWidth={1.75} />}
        </button>
      </div>
      <FieldMessage error={error} success={success} helper={helper} />
    </div>
  );
};

function FieldMessage({
  error,
  success,
  helper,
}: {
  error?: React.ReactNode;
  success?: React.ReactNode;
  helper?: React.ReactNode;
}) {
  if (error) {
    return (
      <p className="flex items-center gap-1.5 text-[13px] font-medium text-danger">
        <AlertCircle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
        {error}
      </p>
    );
  }
  if (success) {
    return (
      <p className="flex items-center gap-1.5 text-[13px] font-medium text-success">
        <Check className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
        {success}
      </p>
    );
  }
  if (helper) {
    return <p className="text-[13px] text-text-muted">{helper}</p>;
  }
  return null;
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: React.ReactNode;
}

export const Textarea: React.FC<TextareaProps> = ({ label, className, id, ...props }) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <div className="flex flex-col gap-2">
      {label && (
        <label htmlFor={inputId} className="text-[13px] font-medium leading-none text-text">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        {...props}
        className={cn(fieldClass, 'h-auto min-h-20 py-2.5', className)}
      />
    </div>
  );
};

export const selectClass = fieldClass;
