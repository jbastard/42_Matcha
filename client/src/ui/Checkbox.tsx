import * as RadixCheckbox from '@radix-ui/react-checkbox';
import { Check } from 'lucide-react';
import { useId } from 'react';

type CheckboxProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
};

export function Checkbox({ label, checked, onChange, disabled }: CheckboxProps) {
  const id = useId();
  return (
    <div className="flex min-h-touch items-center gap-xs md:min-h-touch-compact">
      <RadixCheckbox.Root
        id={id}
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
        disabled={disabled}
        className="flex size-icon-lg shrink-0 items-center justify-center rounded-chip border border-border-strong bg-surface text-on-primary aria-checked:border-primary aria-checked:bg-primary disabled:opacity-60"
      >
        <RadixCheckbox.Indicator>
          <Check aria-hidden="true" className="size-icon-sm" strokeWidth={3} />
        </RadixCheckbox.Indicator>
      </RadixCheckbox.Root>
      <label htmlFor={id}>{label}</label>
    </div>
  );
}
