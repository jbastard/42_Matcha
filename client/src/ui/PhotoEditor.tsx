import 'react-easy-crop/react-easy-crop.css';
import clsx from 'clsx';
import { RotateCcw, RotateCw } from 'lucide-react';
import { useState } from 'react';
import Cropper, { type Area } from 'react-easy-crop';
import { Button } from './Button.tsx';
import { Dialog } from './Dialog.tsx';
import { IconButton } from './IconButton.tsx';
import { Slider } from './Slider.tsx';

export const FILTERS = [
  { value: 'original', label: 'Original', css: 'none' },
  { value: 'mono', label: 'Black and white', css: 'grayscale(1)' },
  { value: 'warm', label: 'Warm', css: 'sepia(0.25) saturate(1.2)' },
  { value: 'cool', label: 'Cool', css: 'hue-rotate(-12deg) saturate(1.1) brightness(1.03)' },
  { value: 'vivid', label: 'Vivid', css: 'saturate(1.5) contrast(1.1)' },
] as const;

export type PhotoFilter = (typeof FILTERS)[number]['value'];

const LONG_SIDE = 2000;
const JPEG_QUALITY = 0.92;
const PORTRAIT = 4 / 5;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

export async function exportEdited(url: string, area: Area, rotation: number, filter: PhotoFilter): Promise<Blob> {
  const image = await loadImage(url);
  const turned = rotation % 180 !== 0;
  const rotated = document.createElement('canvas');
  rotated.width = turned ? image.naturalHeight : image.naturalWidth;
  rotated.height = turned ? image.naturalWidth : image.naturalHeight;
  const rotatedContext = rotated.getContext('2d');
  if (!rotatedContext) throw new Error('Canvas is not available');
  rotatedContext.translate(rotated.width / 2, rotated.height / 2);
  rotatedContext.rotate((rotation * Math.PI) / 180);
  rotatedContext.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);

  const scale = Math.min(1, LONG_SIDE / Math.max(area.width, area.height));
  const output = document.createElement('canvas');
  output.width = Math.round(area.width * scale);
  output.height = Math.round(area.height * scale);
  const context = output.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  context.filter = FILTERS.find((candidate) => candidate.value === filter)?.css ?? 'none';
  context.drawImage(rotated, area.x, area.y, area.width, area.height, 0, 0, output.width, output.height);
  return new Promise((resolve, reject) => {
    output.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export failed'))), 'image/jpeg', JPEG_QUALITY);
  });
}

type PhotoEditorProps = {
  imageUrl: string;
  fileName: string;
  queueLabel?: string;
  onSave: (edited: Blob) => void;
  onUseAsIs: () => void;
  onCancel: () => void;
  saving?: boolean;
  open?: boolean;
  defaultFilter?: PhotoFilter;
};

export function PhotoEditor({ imageUrl, fileName, queueLabel, onSave, onUseAsIs, onCancel, saving = false, open = true, defaultFilter = 'original' }: PhotoEditorProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [filter, setFilter] = useState<PhotoFilter>(defaultFilter);
  const [area, setArea] = useState<Area | null>(null);
  const css = FILTERS.find((candidate) => candidate.value === filter)?.css ?? 'none';

  async function save() {
    if (!area) return;
    onSave(await exportEdited(imageUrl, area, rotation, filter));
  }

  return (
    <Dialog
      title="Edit your photo"
      description={queueLabel ? `${fileName}, ${queueLabel}` : fileName}
      open={open}
      onOpenChange={(next) => !next && onCancel()}
    >
      <div className="flex flex-col gap-sm">
        <div className="relative aspect-portrait w-full overflow-hidden rounded-card bg-surface-muted">
          <Cropper
            image={imageUrl}
            crop={crop}
            zoom={zoom}
            rotation={rotation}
            aspect={PORTRAIT}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
            disableAutomaticStylesInjection
            style={{ mediaStyle: { filter: css } }}
            mediaProps={{ alt: 'Photo being edited' }}
          />
        </div>
        <div className="flex items-end gap-xs">
          <div className="grow">
            <Slider label="Zoom" min={1} max={3} step={0.1} value={zoom} onChange={setZoom} format={(value) => `${value.toFixed(1)}x`} />
          </div>
          <IconButton icon={RotateCcw} label="Rotate left" variant="secondary" onClick={() => setRotation((rotation + 270) % 360)} />
          <IconButton icon={RotateCw} label="Rotate right" variant="secondary" onClick={() => setRotation((rotation + 90) % 360)} />
        </div>
        <fieldset className="flex flex-col gap-2xs">
          <legend className="mb-2xs font-label">Filter</legend>
          <div className="grid grid-cols-5 gap-2xs">
            {FILTERS.map((candidate) => (
              <label key={candidate.value} className="flex cursor-pointer flex-col items-center gap-3xs text-center text-caption">
                <input
                  type="radio"
                  name="photo-filter"
                  value={candidate.value}
                  checked={filter === candidate.value}
                  onChange={() => setFilter(candidate.value)}
                  className="peer sr-only"
                />
                <img
                  src={imageUrl}
                  alt=""
                  style={{ filter: candidate.css }}
                  className={clsx(
                    'aspect-portrait w-full rounded-chip object-cover ring-offset-2 ring-offset-surface-raised peer-focus-visible:ring-2 peer-focus-visible:ring-focus',
                    filter === candidate.value ? 'ring-2 ring-primary' : 'opacity-80',
                  )}
                />
                <span className={clsx(filter === candidate.value && 'font-label')}>{candidate.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col-reverse gap-2xs md:flex-row md:justify-end">
          <Button variant="ghost" disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="secondary" disabled={saving} onClick={onUseAsIs}>
            Use as is
          </Button>
          <Button loading={saving} disabled={!area} onClick={save}>
            Save
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
