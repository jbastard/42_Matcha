import { Wordmark } from '../../ui/Wordmark.tsx';
import { ShowcasePage, Specimen } from '../ShowcasePage.tsx';

const ICONS = [
  { src: '/favicon.ico', label: 'favicon.ico, 16, 32 and 48 px', className: 'size-icon-xl' },
  { src: '/favicon.svg', label: 'favicon.svg, any size', className: 'size-icon-xl' },
  { src: '/apple-touch-icon.png', label: 'apple-touch-icon.png, 180 px', className: 'size-emblem' },
  { src: '/icon-192.png', label: 'icon-192.png, web manifest', className: 'size-emblem' },
  { src: '/icon-512.png', label: 'icon-512.png, web manifest', className: 'size-emblem' },
];

export function BrandPage() {
  return (
    <ShowcasePage slug="brand">
      <Specimen title="Wordmark" className="items-baseline">
        <Wordmark />
        <Wordmark size="lg" />
        <Wordmark to="/" />
      </Specimen>
      <Specimen title="Favicon and app icons" className="items-end">
        {ICONS.map((icon) => (
          <figure key={icon.src} className="flex flex-col items-center gap-2xs">
            <img src={icon.src} alt="Matcha icon" className={icon.className} />
            <figcaption className="text-small text-text-muted">{icon.label}</figcaption>
          </figure>
        ))}
      </Specimen>
    </ShowcasePage>
  );
}
