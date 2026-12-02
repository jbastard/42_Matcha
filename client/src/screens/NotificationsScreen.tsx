import { BellOff } from 'lucide-react';
import { EmptyState } from '../ui/EmptyState.tsx';
import { NotificationRow } from '../ui/NotificationRow.tsx';
import type { NotificationData } from '../ui/types.ts';
import { ListPanel, ListSkeleton, LoadMore, PageTitle, profilePath } from './parts.tsx';

type NotificationsScreenProps = {
  status: 'loading' | 'ready';
  notifications: NotificationData[];
  onLoadMore?: () => void;
  loadingMore?: boolean;
  now?: Date;
  linkOf?: (notification: NotificationData) => string;
};

export function NotificationsScreen({
  status,
  notifications,
  onLoadMore,
  loadingMore,
  now,
  linkOf = (notification) => profilePath(notification.actor.id),
}: NotificationsScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-md">
      <PageTitle title="Notifications" />
      {status === 'loading' && <ListSkeleton label="Loading notifications" />}
      {status === 'ready' && notifications.length === 0 && (
        <EmptyState icon={BellOff} message="All quiet for now. Crushes, visits and messages show up here." />
      )}
      {status === 'ready' && notifications.length > 0 && (
        <ListPanel>
          <ul className="flex flex-col gap-3xs">
            {notifications.map((notification) => (
              <li key={notification.id}>
                <NotificationRow notification={notification} to={linkOf(notification)} now={now} />
              </li>
            ))}
          </ul>
          <LoadMore onLoadMore={onLoadMore} loading={loadingMore} />
        </ListPanel>
      )}
    </div>
  );
}
