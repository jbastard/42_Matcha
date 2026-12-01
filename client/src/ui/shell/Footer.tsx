import { TextLink } from '../TextLink.tsx';
import { Wordmark } from '../Wordmark.tsx';

const LINKS = [
  { to: '/about', label: 'About' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
];

export function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-content flex-col gap-xs px-sm py-md md:flex-row md:items-center md:justify-between">
        <Wordmark />
        <ul className="flex flex-wrap gap-sm">
          {LINKS.map(({ to, label }) => (
            <li key={to}>
              <TextLink to={to} className="text-small">
                {label}
              </TextLink>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
