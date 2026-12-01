import clsx from 'clsx';
import { Link } from 'react-router';
import { ProfilePicture } from './ProfilePicture.tsx';
import { relativeTime } from './format.ts';
import type { ConversationSummary } from './types.ts';

export function ConversationRow({ conversation, to, now }: { conversation: ConversationSummary; to: string; now?: Date }) {
  const { other, lastMessage, unread } = conversation;
  return (
    <Link to={to} className="group flex items-center gap-xs rounded-card p-2xs hover:bg-surface-muted">
      <ProfilePicture name={other.username} src={other.profilePictureUrl} online={other.online} decorative />
      <div className="flex min-w-none grow flex-col">
        <p className="flex items-baseline justify-between gap-xs">
          <span className={clsx('truncate group-hover:underline', unread ? 'font-strong' : 'font-label')}>
            {other.username}
          </span>
          {lastMessage && (
            <time dateTime={lastMessage.createdAt} className="shrink-0 text-caption text-text-muted">
              {relativeTime(lastMessage.createdAt, now)}
            </time>
          )}
        </p>
        <p className={clsx('truncate text-small', unread ? 'text-text' : 'text-text-muted')}>
          {other.online && <span className="sr-only">Online. </span>}
          {lastMessage ? `${lastMessage.sentByMe ? 'You: ' : ''}${lastMessage.body}` : 'Say hi, you are connected.'}
        </p>
      </div>
      {unread && (
        <span className="block size-dot shrink-0 rounded-circle bg-accent">
          <span className="sr-only">Unread</span>
        </span>
      )}
    </Link>
  );
}
