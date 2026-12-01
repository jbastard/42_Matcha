import clsx from 'clsx';
import { useId, type TextareaHTMLAttributes } from 'react';
import { describedBy, Field, inputClasses } from './Field.tsx';

type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value' | 'id' | 'maxLength'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  hint?: string;
  error?: string;
};

export function TextArea({ label, hint, error, value, onChange, maxLength, rows = 4, ...props }: TextAreaProps) {
  const counterId = useId();
  const over = value.length > maxLength;
  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      extra={
        <span id={counterId} className={clsx('text-small', over ? 'text-danger' : 'text-text-muted')}>
          {value.length} / {maxLength}
        </span>
      }
    >
      {(control) => (
        <textarea
          {...control}
          {...props}
          aria-describedby={describedBy(control['aria-describedby'], counterId)}
          rows={rows}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={inputClasses('py-2xs')}
        />
      )}
    </Field>
  );
}
