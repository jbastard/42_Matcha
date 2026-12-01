import clsx from 'clsx';
import { Heart, HeartHandshake } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from './Button.tsx';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { RelationStatus } from './RelationStatus.tsx';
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
        <RelationStatus icon={<HeartHandshake aria-hidden="true" className="size-icon" />}>Connected</RelationStatus>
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
        <RelationStatus
          icon={
            <Heart
              key={pops}
              aria-hidden="true"
              className={clsx('size-icon fill-current', pops > 0 && 'motion-safe:animate-crush')}
            />
          }
        >
          Crush sent
        </RelationStatus>
        <Button variant="ghost" size="sm" loading={pending} onClick={onUncrush}>
          Uncrush
        </Button>
      </div>
    );
  }

  if (!hasProfilePicture) {
    return (
      <div className="flex flex-col items-start gap-2xs">
        <Button variant="accent" icon={Heart} disabled aria-describedby={noteId}>
          Crush
        </Button>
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
      <Button
        variant="accent"
        icon={Heart}
        loading={pending}
        onClick={crush}
        aria-describedby={relation.crushedMe ? noteId : undefined}
      >
        {relation.crushedMe ? 'Crush back' : 'Crush'}
      </Button>
    </div>
  );
}
