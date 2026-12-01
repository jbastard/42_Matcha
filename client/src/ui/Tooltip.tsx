import * as RadixTooltip from '@radix-ui/react-tooltip';
import type { ReactNode } from 'react';

export const TooltipProvider = RadixTooltip.Provider;

type TooltipProps = { content: string; children: ReactNode; defaultOpen?: boolean };

export function Tooltip({ content, children, defaultOpen }: TooltipProps) {
  return (
    <RadixTooltip.Root defaultOpen={defaultOpen}>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Content className="z-50 my-3xs max-w-popover rounded-chip bg-text px-2xs py-3xs text-small text-background shadow-overlay">
        {content}
      </RadixTooltip.Content>
    </RadixTooltip.Root>
  );
}
