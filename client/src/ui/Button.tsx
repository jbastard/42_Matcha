import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { Link, type LinkProps } from 'react-router';
import { busyProps, ControlIcon, DISABLED_CLASSES, linkClassName } from './control.tsx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'neutral' | 'accent';
export type ButtonSize = 'md' | 'sm';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'border border-border-strong bg-surface text-text hover:bg-surface-muted',
  ghost: 'text-primary hover:bg-primary-subtle',
  danger: 'bg-danger text-on-danger hover:bg-danger-hover',
  neutral: 'border border-border bg-surface-muted text-text hover:bg-surface',
  accent: 'bg-accent text-on-accent hover:bg-accent-hover',
};

const SIZES: Record<ButtonSize, string> = {
  md: 'min-h-touch px-md text-body',
  sm: 'touch-target px-sm text-small',
};

export function buttonClasses(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string): string {
  return clsx(
    'inline-flex shrink-0 items-center justify-center gap-2xs rounded-pill font-label transition-colors',
    DISABLED_CLASSES,
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  loading?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
};

export function Button({
  variant,
  size,
  icon,
  loading = false,
  disabled,
  type = 'button',
  className,
  children,
  ref,
  ...props
}: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      {...busyProps(loading, disabled)}
      className={buttonClasses(variant, size, className)}
      {...props}
    >
      <ControlIcon icon={icon} loading={loading} className="size-icon shrink-0" />
      {children}
    </button>
  );
}

type ButtonLinkProps = LinkProps & { variant?: ButtonVariant; size?: ButtonSize; icon?: LucideIcon };

export function ButtonLink({ variant, size, icon, className, children, ...props }: ButtonLinkProps) {
  return (
    <Link className={buttonClasses(variant, size, linkClassName(className))} {...props}>
      <ControlIcon icon={icon} className="size-icon shrink-0" />
      {children}
    </Link>
  );
}
