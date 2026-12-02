import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '../ui/Button.tsx';
import { IconLink } from '../ui/IconButton.tsx';
import { InlineAlert } from '../ui/InlineAlert.tsx';
import { MessageBubble } from '../ui/MessageBubble.tsx';
import { MessageComposer } from '../ui/MessageComposer.tsx';
import { PresenceIndicator } from '../ui/PresenceIndicator.tsx';
import { ProfilePicture } from '../ui/ProfilePicture.tsx';
import { Loading, MessageSkeleton, Skeleton } from '../ui/Skeleton.tsx';
import type { MessageData, Presence, UserRef } from '../ui/types.ts';
import { profilePath } from './parts.tsx';

type Other = UserRef & Presence & { firstName: string };

type ConversationScreenProps =
  | { status: 'loading' }
  | {
      status: 'ready';
      other: Other;
      open: boolean;
      messages: MessageData[];
      draft: string;
      onDraftChange: (draft: string) => void;
      onSend: () => void;
      sending?: boolean;
      sendError?: string;
      onLoadEarlier?: () => void;
      loadingEarlier?: boolean;
      headerActions?: ReactNode;
      pinned?: ReactNode;
    };

function Header({ other, actions }: { other: Other; actions?: ReactNode }) {
  return (
    <div className="flex items-center gap-xs border-b border-border pb-xs">
      <IconLink to="/chat" icon={ArrowLeft} label="All conversations" />
      <Link to={profilePath(other.id)} className="group flex min-w-none items-center gap-xs">
        <ProfilePicture name={other.firstName} src={other.profilePictureUrl} online={other.online} decorative />
        <span className="flex min-w-none flex-col">
          <span className="truncate font-label group-hover:underline">{other.firstName}</span>
          <PresenceIndicator presence={other} />
        </span>
      </Link>
      {actions && <div className="ml-auto flex shrink-0 items-center gap-3xs">{actions}</div>}
    </div>
  );
}

export function ConversationScreen(props: ConversationScreenProps) {
  if (props.status === 'loading') {
    return (
      <>
        <h1 className="sr-only">Conversation</h1>
        <Loading label="Loading the conversation" className="mx-auto flex w-full max-w-prose flex-col gap-sm">
          <div className="flex items-center gap-xs border-b border-border pb-xs">
            <Skeleton className="size-picture rounded-circle" />
            <Skeleton className="h-sm w-1/3" />
          </div>
          <MessageSkeleton />
          <MessageSkeleton mine />
          <MessageSkeleton />
        </Loading>
      </>
    );
  }

  const { other, open, messages, draft, onDraftChange, onSend, sending, sendError, onLoadEarlier, loadingEarlier, headerActions, pinned } = props;
  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-sm">
      <h1 className="sr-only">Conversation with {other.firstName}</h1>
      <Header other={other} actions={headerActions} />
      {open && pinned}
      {open ? (
        <section aria-label="Messages" className="flex flex-col gap-sm">
          {onLoadEarlier && (
            <div className="flex justify-center">
              <Button variant="ghost" size="sm" loading={loadingEarlier} onClick={onLoadEarlier}>
                Load earlier messages
              </Button>
            </div>
          )}
          {messages.length === 0 ? (
            <p className="py-lg text-center text-text-muted">It's mutual! Say hi to {other.firstName}.</p>
          ) : (
            <ol className="flex flex-col gap-2xs">
              {messages.map((message) => (
                <li key={message.id} className="flex flex-col">
                  <MessageBubble message={message} />
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : (
        <InlineAlert tone="info" title="This conversation is closed">
          You and {other.firstName} are no longer connected. If you connect again, your messages come back.
        </InlineAlert>
      )}
      <MessageComposer value={draft} onChange={onDraftChange} onSend={onSend} closed={!open} sending={sending} error={sendError} />
    </div>
  );
}
