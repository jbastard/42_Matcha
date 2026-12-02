import { closestCenter, DndContext, type DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import clsx from 'clsx';
import { GripVertical, ImagePlus, Star, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from './Button.tsx';
import { IconButton } from './IconButton.tsx';
import { InlineAlert } from './InlineAlert.tsx';
import type { Photo } from './types.ts';

export const MAX_PHOTOS = 5;
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type GalleryProps = {
  photos: Photo[];
  onAddFiles: (files: File[]) => void;
  onReorder: (photoIds: string[]) => void;
  onDelete: (id: string) => void;
  onChooseProfilePicture: (id: string) => void;
  messages?: string[];
  uploading?: boolean;
  headingLevel?: 2 | 3;
};

function Tile({ photo, label, handle, actions }: { photo: Photo; label: string; handle?: ReactNode; actions: ReactNode }) {
  return (
    <div className="flex flex-col gap-3xs">
      <div className="relative aspect-portrait overflow-hidden rounded-card bg-surface-muted">
        <img src={photo.url} alt={label} className="size-full object-cover" />
        {photo.isProfilePicture && (
          <span className="absolute top-2xs left-2xs flex items-center gap-3xs rounded-pill bg-primary px-2xs text-caption font-label text-on-primary">
            <Star aria-hidden="true" className="size-icon-sm" />
            Profile Picture
          </span>
        )}
        {handle && <div className="absolute top-2xs right-2xs">{handle}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-3xs">{actions}</div>
    </div>
  );
}

function SortableTile({ photo, label, onDelete, onChooseProfilePicture }: { photo: Photo; label: string; onDelete: () => void; onChooseProfilePicture: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={clsx(isDragging && 'z-10 opacity-80')}>
      <Tile
        photo={photo}
        label={label}
        handle={
          <button
            ref={setActivatorNodeRef}
            type="button"
            aria-label={`Move ${label}`}
            className="flex size-touch cursor-grab touch-none items-center justify-center rounded-pill bg-surface-raised text-text shadow-card active:cursor-grabbing"
            {...attributes}
            {...listeners}
          >
            <GripVertical aria-hidden="true" className="size-icon" />
          </button>
        }
        actions={
          <>
            <Button variant="ghost" size="sm" icon={Star} onClick={onChooseProfilePicture}>
              Set as Profile Picture
            </Button>
            <IconButton icon={Trash2} label={`Delete ${label}`} variant="danger" onClick={onDelete} />
          </>
        }
      />
    </li>
  );
}

export function Gallery({ photos, onAddFiles, onReorder, onDelete, onChooseProfilePicture, messages = [], uploading = false, headingLevel = 3 }: GalleryProps) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const picture = photos.find((photo) => photo.isProfilePicture);
  const others = photos.filter((photo) => !photo.isProfilePicture);
  const full = photos.length >= MAX_PHOTOS;
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const labelOf = (photo: Photo) => `photo ${photos.indexOf(photo) + 1} of ${photos.length}`;

  function dragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const ids = others.map((photo) => photo.id);
    onReorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  }

  const zone = useRef<HTMLElement>(null);
  const onFiles = useRef(onAddFiles);

  useEffect(() => {
    onFiles.current = onAddFiles;
  });

  useEffect(() => {
    const element = zone.current;
    if (!element || full) return;
    function over(event: DragEvent) {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      setDragging(true);
    }
    function leave() {
      setDragging(false);
    }
    function drop(event: DragEvent) {
      event.preventDefault();
      setDragging(false);
      onFiles.current([...(event.dataTransfer?.files ?? [])]);
    }
    element.addEventListener('dragover', over);
    element.addEventListener('dragleave', leave);
    element.addEventListener('drop', drop);
    return () => {
      element.removeEventListener('dragover', over);
      element.removeEventListener('dragleave', leave);
      element.removeEventListener('drop', drop);
    };
  }, [full]);

  return (
    <section
      ref={zone}
      aria-labelledby={`${inputId}-title`}
      className={clsx('flex flex-col gap-sm rounded-card border-2 border-dashed p-sm transition-colors', dragging ? 'border-primary bg-primary-subtle' : 'border-transparent')}
    >
      <div className="flex flex-wrap items-center justify-between gap-xs">
        <Heading id={`${inputId}-title`} className={headingLevel === 2 ? 'text-heading' : 'text-subheading'}>
          Photos
        </Heading>
        <p className="text-small text-text-muted" aria-live="polite">
          {photos.length} of {MAX_PHOTOS}
        </p>
      </div>
      {messages.map((message) => (
        <InlineAlert key={message} tone="danger">
          {message}
        </InlineAlert>
      ))}
      <ul className="grid grid-cols-2 gap-xs md:grid-cols-3">
        {picture && (
          <li>
            <Tile
              photo={picture}
              label={`Profile Picture, ${labelOf(picture)}`}
              actions={<IconButton icon={Trash2} label="Delete the Profile Picture" variant="danger" onClick={() => onDelete(picture.id)} />}
            />
          </li>
        )}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={dragEnd}>
          <SortableContext items={others.map((photo) => photo.id)} strategy={rectSortingStrategy}>
            {others.map((photo) => (
              <SortableTile
                key={photo.id}
                photo={photo}
                label={labelOf(photo)}
                onDelete={() => onDelete(photo.id)}
                onChooseProfilePicture={() => onChooseProfilePicture(photo.id)}
              />
            ))}
          </SortableContext>
        </DndContext>
      </ul>
      {!full && (
        <div className="flex flex-wrap items-center gap-xs">
          <input
            id={inputId}
            type="file"
            multiple
            accept={ACCEPTED_TYPES.join(',')}
            className="sr-only"
            onChange={(event) => {
              onAddFiles([...(event.target.files ?? [])]);
              event.target.value = '';
            }}
          />
          <label
            htmlFor={inputId}
            aria-disabled={uploading || undefined}
            className="inline-flex min-h-touch cursor-pointer items-center gap-2xs rounded-pill border border-border-strong bg-surface px-md font-label text-text hover:bg-surface-muted has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
          >
            <ImagePlus aria-hidden="true" className="size-icon" />
            {uploading ? 'Uploading...' : 'Add photos'}
          </label>
          <p className="text-small text-text-muted">or drop them here. JPEG, PNG or WebP, 10 MB at most.</p>
        </div>
      )}
    </section>
  );
}
