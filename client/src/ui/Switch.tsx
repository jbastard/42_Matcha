import * as RadixSwitch from '@radix-ui/react-switch';
import { useId } from 'react';

type SwitchProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
  disabled?: boolean;
};

export function Switch({ label, checked, onChange, hint, disabled }: SwitchProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="flex min-h-touch items-center justify-between gap-sm">
      <div className="flex flex-col">
        <label htmlFor={id} className="font-label">
          {label}
        </label>
        {hint && (
          <p id={hintId} className="text-small text-text-muted">
            {hint}
          </p>
        )}
      </div>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        aria-describedby={hint ? hintId : undefined}
        className="relative inline-flex h-icon-lg w-avatar-sm shrink-0 items-center rounded-pill border border-border-strong bg-surface-muted p-4xs transition-colors aria-checked:border-primary aria-checked:bg-primary disabled:opacity-60"
      >
        <RadixSwitch.Thumb className="block size-icon-sm rounded-circle bg-text-muted shadow-card transition-transform aria-checked:translate-x-2xs aria-checked:bg-on-primary" />
      </RadixSwitch.Root>
    </div>
  );
}
