import clsx from 'clsx';
import { dayAndTime } from './format.ts';
import type { Presence } from './types.ts';

export function presenceText({ online, lastSeenAt }: Presence): string {
  if (online) return 'Online';
  if (!lastSeenAt) return 'Not seen yet';
  return `Last seen ${dayAndTime(lastSeenAt)}`;
}

export function PresenceIndicator({ presence }: { presence: Presence }) {
  return (
    <p className="flex items-center gap-2xs text-small text-text-muted">
      <span
        aria-hidden="true"
        className={clsx('block size-2xs shrink-0 rounded-circle', presence.online ? 'bg-online' : 'bg-border-strong')}
      />
      {presenceText(presence)}
    </p>
  );
}
