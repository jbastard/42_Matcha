import type { InputHTMLAttributes } from 'react';
import { Field, inputClasses } from './Field.tsx';

type DateFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'id' | 'type'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
};

export function DateField({ label, hint, error, value, onChange, ...props }: DateFieldProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <input
          {...control}
          {...props}
          type="date"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={inputClasses('md:max-w-popover')}
        />
      )}
    </Field>
  );
}
