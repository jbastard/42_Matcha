import clsx from 'clsx';
import { timeOfDay } from './format.ts';
import type { MessageData } from './types.ts';

export function MessageBubble({ message }: { message: MessageData }) {
  return (
    <div className={clsx('flex max-w-4/5 flex-col gap-4xs md:max-w-2/3', message.mine ? 'items-end self-end' : 'items-start self-start')}>
      <p
        className={clsx(
          'rounded-card px-xs py-2xs break-words whitespace-pre-wrap',
          message.mine ? 'rounded-br-chip bg-primary text-on-primary' : 'rounded-bl-chip bg-surface-muted text-text',
        )}
      >
        {message.body}
      </p>
      <p className="px-3xs text-caption text-text-muted">
        <span className="sr-only">{message.mine ? 'You, ' : ''}</span>
        <time dateTime={message.createdAt}>{timeOfDay(message.createdAt)}</time>
      </p>
    </div>
  );
}
