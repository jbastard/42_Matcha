import clsx from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { IconButton } from './IconButton.tsx';
import type { Photo } from './types.ts';

export function PhotoCarousel({ name, photos }: { name: string; photos: Photo[] }) {
  const [index, setIndex] = useState(0);
  const photo = photos[index];
  if (!photo) return null;
  const many = photos.length > 1;
  return (
    <section aria-roledescription="carousel" aria-label={`${name}'s photos`} className="flex flex-col gap-2xs">
      <div className="relative aspect-portrait overflow-hidden rounded-card bg-surface-muted">
        <img
          src={photo.url}
          alt={`${name}, ${index + 1} of ${photos.length}`}
          className="size-full object-cover"
        />
        {many && (
          <>
            <IconButton
              icon={ChevronLeft}
              label="Previous photo"
              variant="secondary"
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
              className="absolute top-1/2 left-2xs -translate-y-1/2 shadow-card"
            />
            <IconButton
              icon={ChevronRight}
              label="Next photo"
              variant="secondary"
              disabled={index === photos.length - 1}
              onClick={() => setIndex(index + 1)}
              className="absolute top-1/2 right-2xs -translate-y-1/2 shadow-card"
            />
          </>
        )}
      </div>
      {many && (
        <div className="flex justify-center gap-3xs">
          {photos.map((other, position) => (
            <button
              key={other.id}
              type="button"
              aria-label={`Show photo ${position + 1}`}
              aria-current={position === index || undefined}
              onClick={() => setIndex(position)}
              className="flex size-touch items-center justify-center rounded-pill md:size-touch-compact"
            >
              <span
                aria-hidden="true"
                className={clsx(
                  'block size-2xs rounded-circle',
                  position === index ? 'bg-primary' : 'bg-border-strong',
                )}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
