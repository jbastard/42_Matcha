import * as RadixToast from '@radix-ui/react-toast';
import clsx from 'clsx';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

export const ToastProvider = RadixToast.Provider;

export function ToastViewport() {
  return (
    <RadixToast.Viewport className="fixed inset-x-none bottom-tabbar z-50 flex flex-col gap-2xs p-sm md:right-none md:bottom-none md:left-auto md:w-full md:max-w-toast" />
  );
}

type ToastProps = {
  title: string;
  description?: string;
  leading?: ReactNode;
  action?: { label: string; altText: string; onClick: () => void };
  tone?: 'default' | 'romance';
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  duration?: number;
};

export function Toast({
  title,
  description,
  leading,
  action,
  tone = 'default',
  open,
  defaultOpen,
  onOpenChange,
  duration,
}: ToastProps) {
  return (
    <RadixToast.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      duration={duration}
      className={clsx(
        'flex items-start gap-xs rounded-card border bg-surface-raised p-xs text-text shadow-overlay motion-safe:animate-enter',
        tone === 'romance' ? 'border-accent' : 'border-border',
      )}
    >
      {leading}
      <div className="flex grow flex-col">
        <RadixToast.Title className="font-label">{title}</RadixToast.Title>
        {description && <RadixToast.Description className="text-small text-text-muted">{description}</RadixToast.Description>}
      </div>
      {action && (
        <RadixToast.Action
          altText={action.altText}
          onClick={action.onClick}
          className="min-h-touch rounded-pill px-xs font-label text-primary hover:bg-primary-subtle md:min-h-touch-compact"
        >
          {action.label}
        </RadixToast.Action>
      )}
      <RadixToast.Close
        aria-label="Dismiss"
        className="-m-3xs flex size-touch shrink-0 items-center justify-center rounded-pill text-text-muted hover:bg-surface-muted md:size-touch-compact"
      >
        <X aria-hidden="true" className="size-icon-sm" />
      </RadixToast.Close>
    </RadixToast.Root>
  );
}
