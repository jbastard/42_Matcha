import { MessageCircle } from 'lucide-react';
import { ButtonLink } from '../ui/Button.tsx';
import { ConversationRow } from '../ui/ConversationRow.tsx';
import { EmptyState } from '../ui/EmptyState.tsx';
import { ErrorState } from '../ui/ErrorState.tsx';
import type { ConversationSummary } from '../ui/types.ts';
import { ListPanel, ListSkeleton, PageTitle } from './parts.tsx';

type ConversationsScreenProps = {
  status: 'loading' | 'error' | 'ready';
  conversations: ConversationSummary[];
  onRetry: () => void;
  retrying?: boolean;
  now?: Date;
};

function Content({ status, conversations, onRetry, retrying, now }: ConversationsScreenProps) {
  if (status === 'loading') return <ListSkeleton label="Loading your conversations" />;
  if (status === 'error') return <ErrorState message="We couldn't load your conversations." onRetry={onRetry} retrying={retrying} />;
  if (conversations.length === 0) {
    return (
      <EmptyState
        icon={MessageCircle}
        message="No conversations yet. A mutual Crush opens one."
        action={<ButtonLink to="/discover">Discover people</ButtonLink>}
      />
    );
  }
  return (
    <ListPanel>
      <ul className="flex flex-col divide-y divide-border">
        {conversations.map((conversation) => (
          <li key={conversation.id}>
            <ConversationRow conversation={conversation} to={`/chat/${conversation.id}`} now={now} />
          </li>
        ))}
      </ul>
    </ListPanel>
  );
}

export function ConversationsScreen(props: ConversationsScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-md">
      <PageTitle title="Conversations" />
      <Content {...props} />
    </div>
  );
}
