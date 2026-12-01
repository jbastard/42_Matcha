import clsx from 'clsx';
import { CircleExclamationPoint } from 'lucide-react';
import { useId, type ReactNode } from 'react';

export type ControlProps = {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
};

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  extra?: ReactNode;
  children: (control: ControlProps) => ReactNode;
};

export function describedBy(...ids: (string | false | undefined)[]): string | undefined {
  const present = ids.filter(Boolean);
  return present.length > 0 ? present.join(' ') : undefined;
}

export function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} className="flex items-start gap-3xs text-small text-danger">
      <CircleExclamationPoint aria-hidden="true" className="mt-4xs size-icon-sm shrink-0" />
      {message}
    </p>
  );
}

export function Field({ label, hint, error, extra, children }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-3xs">
      <div className="flex items-baseline justify-between gap-xs">
        <label htmlFor={id} className="font-label">
          {label}
        </label>
        {extra}
      </div>
      {hint && (
        <p id={hintId} className="text-small text-text-muted">
          {hint}
        </p>
      )}
      {children({
        id,
        'aria-describedby': describedBy(hint && hintId, error && errorId),
        'aria-invalid': error ? true : undefined,
      })}
      {error && <FieldError id={errorId} message={error} />}
    </div>
  );
}

export function inputClasses(className?: string): string {
  return clsx(
    'w-full min-h-touch rounded-control border border-border-strong bg-surface px-xs text-body text-text',
    'placeholder:text-text-muted aria-invalid:border-danger disabled:cursor-not-allowed disabled:bg-surface-muted',
    className,
  );
}
