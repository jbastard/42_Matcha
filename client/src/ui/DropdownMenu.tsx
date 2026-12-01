import * as RadixMenu from '@radix-ui/react-dropdown-menu';
import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type MenuItem = { label: string; icon?: LucideIcon; onSelect: () => void; tone?: 'danger' };

type DropdownMenuProps = {
  trigger: ReactNode;
  items: MenuItem[];
  defaultOpen?: boolean;
  align?: 'start' | 'center' | 'end';
};

export function DropdownMenu({ trigger, items, defaultOpen, align = 'end' }: DropdownMenuProps) {
  return (
    <RadixMenu.Root defaultOpen={defaultOpen} modal={false}>
      <RadixMenu.Trigger asChild>{trigger}</RadixMenu.Trigger>
      <RadixMenu.Content
        align={align}
        className="z-50 my-3xs flex min-w-popover flex-col rounded-control border border-border bg-surface-raised p-3xs text-text shadow-overlay"
      >
        {items.map(({ label, icon: Icon, onSelect, tone }) => (
          <RadixMenu.Item
            key={label}
            onSelect={onSelect}
            className={clsx(
              'flex min-h-touch cursor-pointer items-center gap-xs rounded-chip px-xs outline-none select-none md:min-h-touch-compact md:py-3xs',
              tone === 'danger'
                ? 'text-danger data-highlighted:bg-danger-subtle data-highlighted:text-on-danger-subtle'
                : 'data-highlighted:bg-primary-subtle data-highlighted:text-on-primary-subtle',
            )}
          >
            {Icon && <Icon aria-hidden="true" className="size-icon" />}
            {label}
          </RadixMenu.Item>
        ))}
      </RadixMenu.Content>
    </RadixMenu.Root>
  );
}
