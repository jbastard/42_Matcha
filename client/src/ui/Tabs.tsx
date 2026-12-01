import * as RadixTabs from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';

export type TabItem = { value: string; label: string; content: ReactNode; count?: number };

type TabsProps = {
  label: string;
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
};

export function Tabs({ label, items, value, defaultValue, onValueChange }: TabsProps) {
  return (
    <RadixTabs.Root
      value={value}
      defaultValue={defaultValue ?? items[0]?.value}
      onValueChange={onValueChange}
      className="flex flex-col gap-sm"
    >
      <RadixTabs.List aria-label={label} className="flex gap-3xs overflow-x-auto border-b border-border">
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.value}
            value={item.value}
            className="relative -mb-hairline flex min-h-touch items-center gap-2xs border-b-2 border-transparent px-sm font-label text-text-muted hover:text-text aria-selected:border-primary aria-selected:text-primary"
          >
            {item.label}
            {item.count !== undefined && item.count > 0 && (
              <span className="rounded-pill bg-surface-muted px-2xs text-caption text-text">{item.count}</span>
            )}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content key={item.value} value={item.value}>
          {item.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}

