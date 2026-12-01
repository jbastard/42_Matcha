import * as RadixAvatar from '@radix-ui/react-avatar';
import clsx from 'clsx';
import { initials } from './format.ts';

export type ProfilePictureSize = 'sm' | 'md' | 'lg';

const SIZES: Record<ProfilePictureSize, string> = {
  sm: 'size-picture-sm text-caption',
  md: 'size-picture text-small',
  lg: 'size-picture-lg text-heading',
};

type ProfilePictureProps = {
  name: string;
  src: string | null;
  size?: ProfilePictureSize;
  online?: boolean;
  decorative?: boolean;
};

export function ProfilePicture({ name, src, size = 'md', online = false, decorative = false }: ProfilePictureProps) {
  return (
    <span className="relative inline-flex shrink-0">
      <RadixAvatar.Root
        className={clsx(
          'inline-flex items-center justify-center overflow-hidden rounded-circle bg-surface-muted font-label text-text-muted select-none',
          SIZES[size],
        )}
      >
        {src && (
          <RadixAvatar.Image src={src} alt={decorative ? '' : name} className="size-full object-cover" />
        )}
        <RadixAvatar.Fallback aria-hidden={decorative || undefined} aria-label={decorative ? undefined : name} role={decorative ? undefined : 'img'}>
          {initials(name)}
        </RadixAvatar.Fallback>
      </RadixAvatar.Root>
      {online && (
        <span
          className={clsx(
            'absolute right-none bottom-none block size-dot rounded-circle border-2 border-surface bg-online',
            size === 'lg' && 'right-3xs bottom-3xs',
          )}
        >
          <span className="sr-only">Online</span>
        </span>
      )}
    </span>
  );
}
