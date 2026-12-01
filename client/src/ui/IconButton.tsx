import clsx from 'clsx';
import { LoaderCircle, type LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { Link, type LinkProps } from 'react-router';

export type IconButtonVariant = 'ghost' | 'secondary' | 'primary' | 'danger';

const VARIANTS: Record<IconButtonVariant, string> = {
  ghost: 'text-text hover:bg-surface-muted',
  secondary: 'border border-border-strong bg-surface text-text hover:bg-surface-muted',
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  danger: 'text-danger hover:bg-danger-subtle',
};

export function iconButtonClasses(variant: IconButtonVariant = 'ghost', className?: string): string {
  return clsx(
    'relative inline-flex size-touch shrink-0 items-center justify-center rounded-pill transition-colors',
    'disabled:cursor-not-allowed disabled:opacity-60',
    VARIANTS[variant],
    className,
  );
}

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> & {
  icon: LucideIcon;
  label: string;
  variant?: IconButtonVariant;
  loading?: boolean;
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
};

export function IconButton({
  icon: Icon,
  label,
  variant,
  loading = false,
  disabled,
  type = 'button',
  className,
  children,
  ref,
  ...props
}: IconButtonProps) {
  const Shown = loading ? LoaderCircle : Icon;
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={iconButtonClasses(variant, className)}
      {...props}
    >
      <Shown aria-hidden="true" className={clsx('size-icon-lg', loading && 'motion-safe:animate-spin')} />
      <span className="sr-only">{label}</span>
      {children}
    </button>
  );
}

type IconLinkProps = Omit<LinkProps, 'children' | 'aria-label'> & {
  icon: LucideIcon;
  label: string;
  variant?: IconButtonVariant;
  children?: ReactNode;
};

export function IconLink({ icon: Icon, label, variant, className, children, ...props }: IconLinkProps) {
  return (
    <Link
      className={iconButtonClasses(variant, typeof className === 'string' ? className : undefined)}
      {...props}
    >
      <Icon aria-hidden="true" className="size-icon-lg" />
      <span className="sr-only">{label}</span>
      {children}
    </Link>
  );
}
