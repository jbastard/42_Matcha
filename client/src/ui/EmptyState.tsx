import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

type EmptyStateProps = { icon: LucideIcon; message: string; action?: ReactNode };

export function EmptyState({ icon: Icon, message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-sm px-sm py-xl text-center">
      <span className="flex size-avatar-lg items-center justify-center rounded-circle bg-primary-subtle text-on-primary-subtle">
        <Icon aria-hidden="true" className="size-avatar-sm" />
      </span>
      <p className="max-w-prose text-lead">{message}</p>
      {action}
    </div>
  );
}
