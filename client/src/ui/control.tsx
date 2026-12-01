import clsx from 'clsx';
import { LoaderCircle, type LucideIcon } from 'lucide-react';
import type { LinkProps } from 'react-router';

export const DISABLED_CLASSES =
  'disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60';

export function busyProps(loading: boolean, disabled: boolean | undefined) {
  return { disabled: disabled || loading, 'aria-busy': loading || undefined };
}

export function ControlIcon({ icon, loading = false, className }: { icon?: LucideIcon; loading?: boolean; className: string }) {
  const Shown = loading ? LoaderCircle : icon;
  if (!Shown) return null;
  return <Shown aria-hidden="true" className={clsx(className, loading && 'motion-safe:animate-spin')} />;
}

export function linkClassName(className: LinkProps['className']): string | undefined {
  return typeof className === 'string' ? className : undefined;
}
