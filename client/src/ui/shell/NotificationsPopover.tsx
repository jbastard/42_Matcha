import { Bell, BellOff } from 'lucide-react';
import { Badge } from '../Badge.tsx';
import { IconButton } from '../IconButton.tsx';
import { NotificationRow } from '../NotificationRow.tsx';
import { Popover } from '../Popover.tsx';
import { TextLink } from '../TextLink.tsx';
import type { NotificationData } from '../types.ts';

type NotificationsPopoverProps = {
  unread: number;
  notifications: NotificationData[];
  onOpen: () => void;
  now?: Date;
  defaultOpen?: boolean;
};

export function NotificationsPopover({ unread, notifications, onOpen, now, defaultOpen }: NotificationsPopoverProps) {
  return (
    <Popover
      label="Latest notifications"
      defaultOpen={defaultOpen}
      onOpenChange={(open) => open && onOpen()}
      trigger={
        <IconButton icon={Bell} label="Notifications">
          <Badge count={unread} />
        </IconButton>
      }
    >
      <h2 className="text-subheading">Notifications</h2>
      {notifications.length === 0 ? (
        <p className="flex items-center gap-2xs text-text-muted">
          <BellOff aria-hidden="true" className="size-icon shrink-0" />
          All quiet for now.
        </p>
      ) : (
        <ul className="flex flex-col gap-3xs">
          {notifications.map((notification) => (
            <li key={notification.id}>
              <NotificationRow notification={notification} to={`/profiles/${notification.actor.id}`} now={now} />
            </li>
          ))}
        </ul>
      )}
      <TextLink to="/notifications" className="self-end">
        See all
      </TextLink>
    </Popover>
  );
}
