import * as RadixSelect from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { Field, inputClasses } from './Field.tsx';

export type SelectOption = { value: string; label: string };

type SelectProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  hint?: string;
  error?: string;
  disabled?: boolean;
  defaultOpen?: boolean;
};

export function Select({ label, hint, error, value, onChange, options, disabled, defaultOpen }: SelectProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <RadixSelect.Root value={value} onValueChange={onChange} disabled={disabled} defaultOpen={defaultOpen}>
          <RadixSelect.Trigger
            {...control}
            className={inputClasses('flex items-center justify-between gap-2xs text-left md:max-w-popover')}
          >
            <RadixSelect.Value />
            <RadixSelect.Icon>
              <ChevronDown aria-hidden="true" className="size-icon text-text-muted" />
            </RadixSelect.Icon>
          </RadixSelect.Trigger>
          <RadixSelect.Portal>
            <RadixSelect.Content
              position="popper"
              className="z-50 my-3xs max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden rounded-control border border-border bg-surface-raised text-text shadow-overlay"
            >
              <RadixSelect.Viewport className="p-3xs">
                {options.map((option) => (
                  <RadixSelect.Item
                    key={option.value}
                    value={option.value}
                    className="flex min-h-touch cursor-pointer items-center justify-between gap-xs rounded-chip px-xs outline-none select-none data-highlighted:bg-primary-subtle data-highlighted:text-on-primary-subtle md:min-h-touch-compact md:py-3xs"
                  >
                    <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                    <RadixSelect.ItemIndicator>
                      <Check aria-hidden="true" className="size-icon" />
                    </RadixSelect.ItemIndicator>
                  </RadixSelect.Item>
                ))}
              </RadixSelect.Viewport>
            </RadixSelect.Content>
          </RadixSelect.Portal>
        </RadixSelect.Root>
      )}
    </Field>
  );
}
