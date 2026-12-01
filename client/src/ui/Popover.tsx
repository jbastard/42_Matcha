import * as RadixPopover from '@radix-ui/react-popover';
import type { ReactNode } from 'react';

type PopoverProps = {
  label: string;
  trigger: ReactNode;
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  align?: 'start' | 'center' | 'end';
};

export function Popover({ label, trigger, children, open, defaultOpen, onOpenChange, align = 'end' }: PopoverProps) {
  return (
    <RadixPopover.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          aria-label={label}
          align={align}
          className="z-50 my-3xs flex w-(--radix-popover-content-available-width) max-w-popover flex-col gap-xs rounded-card border border-border bg-surface-raised p-xs text-text shadow-overlay"
        >
          {children}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}

export const PopoverClose = RadixPopover.Close;
