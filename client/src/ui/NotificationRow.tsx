import clsx from 'clsx';
import { Link } from 'react-router';
import { ProfilePicture } from './ProfilePicture.tsx';
import { relativeTime } from './format.ts';
import type { NotificationData, NotificationType } from './types.ts';

export const NOTIFICATION_TEXT: Record<NotificationType, (name: string) => string> = {
  crush: (name) => `${name} has a crush on you.`,
  connection: (name) => `It's mutual! You can now chat with ${name}.`,
  visit: (name) => `${name} visited your profile.`,
  message: (name) => `${name} sent you a message.`,
  uncrush: (name) => `${name} uncrushed you. You're no longer connected.`,
  meetup_proposed: (name) => `${name} proposed a Meetup.`,
  meetup_accepted: (name) => `${name} accepted your Meetup.`,
  meetup_declined: (name) => `${name} declined your Meetup.`,
  meetup_cancelled: (name) => `${name} cancelled your Meetup.`,
  call_missed: (name) => `You missed a call from ${name}.`,
};

export function NotificationRow({ notification, to, now }: { notification: NotificationData; to: string; now?: Date }) {
  const { actor, type, createdAt, read } = notification;
  return (
    <Link
      to={to}
      className={clsx('group flex items-start gap-xs rounded-card p-2xs hover:bg-surface-muted', !read && 'bg-primary-subtle')}
    >
      <ProfilePicture name={actor.username} src={actor.profilePictureUrl} decorative />
      <div className="flex grow flex-col">
        <p className={clsx('group-hover:underline', read ? 'text-text' : 'font-label text-on-primary-subtle')}>
          {NOTIFICATION_TEXT[type](actor.username)}
        </p>
        <time dateTime={createdAt} className={clsx('text-small', read ? 'text-text-muted' : 'text-on-primary-subtle')}>
          {relativeTime(createdAt, now)}
        </time>
      </div>
      {!read && (
        <span className="mt-2xs block size-dot shrink-0 rounded-circle bg-accent">
          <span className="sr-only">Unread</span>
        </span>
      )}
    </Link>
  );
}
