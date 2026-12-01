import * as RadixDialog from '@radix-ui/react-dialog';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { IconButton } from './IconButton.tsx';

type DialogProps = {
  title: string;
  description?: string;
  hideTitle?: boolean;
  trigger?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
  footer?: ReactNode;
};

export const overlayClasses =
  'fixed inset-none z-50 grid place-items-center overflow-y-auto bg-overlay p-sm motion-safe:animate-enter';

export const dialogClasses =
  'flex w-full max-w-dialog flex-col gap-sm rounded-card bg-surface-raised p-md text-text shadow-overlay';

export function Dialog({
  title,
  description,
  hideTitle = false,
  trigger,
  open,
  defaultOpen,
  onOpenChange,
  children,
  footer,
}: DialogProps) {
  const heading = <RadixDialog.Title className="text-subheading">{title}</RadixDialog.Title>;
  return (
    <RadixDialog.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      {trigger && <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger>}
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={overlayClasses}>
          <RadixDialog.Content
            className={dialogClasses}
            {...(description ? {} : { 'aria-describedby': undefined })}
          >
            <div className="flex items-start justify-between gap-xs">
              {hideTitle ? <VisuallyHidden.Root>{heading}</VisuallyHidden.Root> : heading}
              <RadixDialog.Close asChild>
                <IconButton icon={X} label="Close" className="-mt-2xs -mr-2xs ml-auto" />
              </RadixDialog.Close>
            </div>
            {description && (
              <RadixDialog.Description className="text-text-muted">{description}</RadixDialog.Description>
            )}
            {children}
            {footer && <div className="flex flex-col-reverse gap-2xs md:flex-row md:justify-end">{footer}</div>}
          </RadixDialog.Content>
        </RadixDialog.Overlay>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

export const DialogClose = RadixDialog.Close;
