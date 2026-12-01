import clsx from 'clsx';
import { CircleExclamationPoint, CircleCheck, Info, TriangleExclamationPoint, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

const TONES: Record<AlertTone, { icon: LucideIcon; classes: string }> = {
  info: { icon: Info, classes: 'border-info bg-info-subtle text-on-info-subtle' },
  success: { icon: CircleCheck, classes: 'border-success bg-success-subtle text-on-success-subtle' },
  warning: { icon: TriangleExclamationPoint, classes: 'border-warning bg-warning-subtle text-on-warning-subtle' },
  danger: { icon: CircleExclamationPoint, classes: 'border-danger bg-danger-subtle text-on-danger-subtle' },
};

type InlineAlertProps = {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
};

export function InlineAlert({ tone = 'info', title, children, action }: InlineAlertProps) {
  const { icon: Icon, classes } = TONES[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={clsx('flex flex-col gap-xs rounded-control border p-xs md:flex-row md:items-center', classes)}
    >
      <div className="flex grow items-start gap-xs">
        <Icon aria-hidden="true" className="mt-4xs size-icon shrink-0" />
        <div className="flex flex-col">
          {title && <p className="font-strong">{title}</p>}
          <div>{children}</div>
        </div>
      </div>
      {action}
    </div>
  );
}
