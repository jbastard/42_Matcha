import type { InputHTMLAttributes } from 'react';
import { Field, inputClasses } from './Field.tsx';

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'id'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
};

export function TextField({ label, hint, error, value, onChange, type = 'text', ...props }: TextFieldProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <input
          {...control}
          {...props}
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={inputClasses()}
        />
      )}
    </Field>
  );
}
