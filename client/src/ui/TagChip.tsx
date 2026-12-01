import clsx from 'clsx';
import { Check, X } from 'lucide-react';

type TagChipProps = {
  name: string;
  common?: boolean;
  onRemove?: () => void;
};

export function TagChip({ name, common = false, onRemove }: TagChipProps) {
  return (
    <span
      className={clsx(
        'inline-flex min-h-touch-compact items-center gap-3xs rounded-pill border px-xs text-small',
        common
          ? 'border-primary bg-primary-subtle font-label text-on-primary-subtle'
          : 'border-border bg-surface-muted text-text',
        onRemove && 'pr-none',
      )}
    >
      {common && <Check aria-hidden="true" className="size-icon-sm" />}
      <span>#{name}</span>
      {common && <span className="sr-only">, in common</span>}
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove ${name}`}
          onClick={onRemove}
          className="-my-xs inline-flex size-touch items-center justify-center rounded-pill hover:bg-surface md:size-touch-compact md:my-none"
        >
          <X aria-hidden="true" className="size-icon-sm" />
        </button>
      )}
    </span>
  );
}
