import clsx from 'clsx';
import { useId } from 'react';
import { FieldError } from './Field.tsx';

export type RadioOption<Value extends string> = { value: Value; label: string };

type RadioGroupProps<Value extends string> = {
  legend: string;
  name: string;
  value: Value | null;
  onChange: (value: Value) => void;
  options: RadioOption<Value>[];
  hint?: string;
  error?: string;
  disabled?: boolean;
};

export function RadioGroup<Value extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  hint,
  error,
  disabled,
}: RadioGroupProps<Value>) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <fieldset
      className="flex flex-col gap-3xs"
      aria-describedby={clsx(hint && hintId, error && errorId) || undefined}
      disabled={disabled}
    >
      <legend className="font-label">{legend}</legend>
      {hint && (
        <p id={hintId} className="text-small text-text-muted">
          {hint}
        </p>
      )}
      <div className="flex flex-wrap gap-2xs pt-3xs">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-touch cursor-pointer items-center gap-2xs rounded-pill border border-border-strong bg-surface px-sm has-checked:border-primary has-checked:bg-primary-subtle has-checked:text-on-primary-subtle has-disabled:cursor-not-allowed has-disabled:opacity-60"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="size-icon-sm accent-primary"
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && <FieldError id={errorId} message={error} />}
    </fieldset>
  );
}
