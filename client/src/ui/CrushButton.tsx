import clsx from 'clsx';
import { Heart, HeartHandshake, LoaderCircle } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from './Button.tsx';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { TextLink } from './TextLink.tsx';
import type { Relation } from './types.ts';

type CrushButtonProps = {
  name: string;
  relation: Relation;
  hasProfilePicture: boolean;
  onCrush: () => void;
  onUncrush: () => void;
  pending?: boolean;
  uncrushOpen?: boolean;
};

const ACCENT =
  'inline-flex min-h-touch items-center justify-center gap-2xs rounded-pill bg-accent px-md font-label text-on-accent transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60';

export function CrushButton({
  name,
  relation,
  hasProfilePicture,
  onCrush,
  onUncrush,
  pending = false,
  uncrushOpen,
}: CrushButtonProps) {
  const noteId = useId();
  const [pops, setPops] = useState(0);

  function crush() {
    setPops(pops + 1);
    onCrush();
  }

  if (relation.connected) {
    return (
      <div className="flex flex-wrap items-center gap-xs">
        <p className="inline-flex min-h-touch items-center gap-2xs rounded-pill bg-accent-subtle px-md font-label text-on-accent-subtle">
          <HeartHandshake aria-hidden="true" className="size-icon" />
          Connected
        </p>
        <ConfirmDialog
          title={`Uncrush ${name}?`}
          description={`You and ${name} won't be connected anymore, and your conversation closes. It comes back if you connect again.`}
          confirmLabel="Uncrush"
          onConfirm={onUncrush}
          pending={pending}
          defaultOpen={uncrushOpen}
          trigger={
            <Button variant="ghost" size="sm">
              Uncrush
            </Button>
          }
        />
      </div>
    );
  }

  if (relation.crushedByMe) {
    return (
      <div className="flex flex-wrap items-center gap-xs">
        <p className="inline-flex min-h-touch items-center gap-2xs rounded-pill bg-accent-subtle px-md font-label text-on-accent-subtle">
          <Heart
            key={pops}
            aria-hidden="true"
            className={clsx('size-icon fill-current', pops > 0 && 'motion-safe:animate-crush')}
          />
          Crush sent
        </p>
        <Button variant="ghost" size="sm" loading={pending} onClick={onUncrush}>
          Uncrush
        </Button>
      </div>
    );
  }

  if (!hasProfilePicture) {
    return (
      <div className="flex flex-col items-start gap-2xs">
        <button type="button" disabled aria-describedby={noteId} className={ACCENT}>
          <Heart aria-hidden="true" className="size-icon" />
          Crush
        </button>
        <p id={noteId} className="text-small text-text-muted">
          Add a Profile Picture to send a crush. <TextLink to="/me">Add one</TextLink>
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2xs">
      {relation.crushedMe && (
        <p id={noteId} className="text-small font-label text-text">
          {name} has a crush on you.
        </p>
      )}
      <button
        type="button"
        onClick={crush}
        disabled={pending}
        aria-busy={pending || undefined}
        aria-describedby={relation.crushedMe ? noteId : undefined}
        className={ACCENT}
      >
        {pending ? (
          <LoaderCircle aria-hidden="true" className="size-icon motion-safe:animate-spin" />
        ) : (
          <Heart aria-hidden="true" className="size-icon" />
        )}
        {relation.crushedMe ? 'Crush back' : 'Crush'}
      </button>
    </div>
  );
}
