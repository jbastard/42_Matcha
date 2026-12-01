import { ImagePlus, Star, Trash } from 'lucide-react';
import { useId } from 'react';
import { InlineAlert } from './InlineAlert.tsx';
import { IconButton } from './IconButton.tsx';
import type { Photo } from './types.ts';

export const MAX_PHOTOS = 5;

type PhotoManagerProps = {
  photos: Photo[];
  onUpload: (file: File) => void;
  onDelete: (id: string) => void;
  onChooseProfilePicture: (id: string) => void;
  uploading?: boolean;
  error?: string;
  headingLevel?: 2 | 3;
};

export function PhotoManager({
  photos,
  onUpload,
  onDelete,
  onChooseProfilePicture,
  uploading = false,
  error,
  headingLevel = 3,
}: PhotoManagerProps) {
  const inputId = useId();
  const full = photos.length >= MAX_PHOTOS;
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section aria-labelledby={`${inputId}-title`} className="flex flex-col gap-xs">
      <div className="flex items-baseline justify-between gap-xs">
        <Heading id={`${inputId}-title`} className={headingLevel === 2 ? 'text-heading' : 'text-subheading'}>
          Photos
        </Heading>
        <p className="text-small text-text-muted">
          {photos.length} of {MAX_PHOTOS}
        </p>
      </div>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <ul className="grid grid-cols-2 gap-xs md:grid-cols-3">
        {photos.map((photo, index) => (
          <li key={photo.id} className="flex flex-col gap-3xs">
            <div className="relative aspect-portrait overflow-hidden rounded-card bg-surface-muted">
              <img src={photo.url} alt={`You, ${index + 1} of ${photos.length}`} className="size-full object-cover" />
              {photo.isProfilePicture && (
                <span className="absolute top-2xs left-2xs flex items-center gap-3xs rounded-pill bg-primary px-2xs text-caption font-label text-on-primary">
                  <Star aria-hidden="true" className="size-icon-sm" />
                  Profile Picture
                </span>
              )}
            </div>
            <div className="flex justify-end gap-3xs">
              {!photo.isProfilePicture && (
                <IconButton
                  icon={Star}
                  label={`Make photo ${index + 1} your Profile Picture`}
                  onClick={() => onChooseProfilePicture(photo.id)}
                />
              )}
              <IconButton
                icon={Trash}
                label={`Delete photo ${index + 1}`}
                variant="danger"
                onClick={() => onDelete(photo.id)}
              />
            </div>
          </li>
        ))}
        {!full && (
          <li>
            <label
              htmlFor={inputId}
              className="flex aspect-portrait cursor-pointer flex-col items-center justify-center gap-2xs rounded-card border-2 border-dashed border-border-strong bg-surface p-xs text-center text-text-muted hover:border-primary hover:text-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
            >
              <ImagePlus aria-hidden="true" className="size-icon-xl" />
              <span className="font-label">{uploading ? 'Uploading...' : 'Add a photo'}</span>
              <span className="text-caption">JPEG, PNG or WebP</span>
            </label>
            <input
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onUpload(file);
                event.target.value = '';
              }}
            />
          </li>
        )}
      </ul>
      {full && <p className="text-small text-text-muted">That's 5 photos, the maximum. Delete one to add another.</p>}
    </section>
  );
}
