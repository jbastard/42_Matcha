import clsx from 'clsx';
import { Link, type LinkProps } from 'react-router';
import { linkClassName } from './control.tsx';

export const textLinkClasses =
  'rounded-chip font-label text-primary underline decoration-1 underline-offset-2 hover:decoration-2';

export function TextLink({ className, ...props }: LinkProps) {
  return <Link className={clsx(textLinkClasses, linkClassName(className))} {...props} />;
}
