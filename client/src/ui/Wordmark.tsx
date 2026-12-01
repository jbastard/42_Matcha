import clsx from 'clsx';
import { Link } from 'react-router';

type WordmarkProps = { to?: string; size?: 'md' | 'lg' };

export function Wordmark({ to, size = 'md' }: WordmarkProps) {
  const classes = clsx(
    'font-heading font-strong text-primary lowercase',
    size === 'lg' ? 'text-display' : 'text-heading',
  );
  if (!to) return <span className={classes}>matcha</span>;
  return (
    <Link to={to} className={clsx(classes, 'rounded-chip')} aria-label="Matcha, home">
      matcha
    </Link>
  );
}
