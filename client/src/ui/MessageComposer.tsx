import { Lock, SendHorizontal } from 'lucide-react';
import { useId, type FormEvent, type KeyboardEvent } from 'react';
import { describedBy, FieldError, inputClasses } from './Field.tsx';
import { IconButton } from './IconButton.tsx';

export const MAX_MESSAGE_LENGTH = 1000;

type MessageComposerProps = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  closed?: boolean;
  sending?: boolean;
  error?: string;
};

export function MessageComposer({ value, onChange, onSend, closed = false, sending = false, error }: MessageComposerProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const closedId = `${id}-closed`;
  const sendable = !closed && value.trim().length > 0 && value.length <= MAX_MESSAGE_LENGTH;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (sendable && !sending) onSend();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) submit(event);
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3xs">
      <div className="flex items-end gap-2xs">
        <label htmlFor={id} className="sr-only">
          Message
        </label>
        <textarea
          id={id}
          rows={1}
          value={value}
          maxLength={MAX_MESSAGE_LENGTH}
          disabled={closed}
          placeholder={closed ? 'Conversation closed' : 'Write a message'}
          aria-describedby={describedBy(closed && closedId, error && errorId)}
          aria-invalid={error ? true : undefined}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          className={inputClasses('field-sizing-content max-h-2xl resize-none py-2xs')}
        />
        <IconButton type="submit" icon={SendHorizontal} label="Send" variant="primary" disabled={!sendable} loading={sending} />
      </div>
      {closed && (
        <p id={closedId} className="flex items-center gap-2xs text-small text-text-muted">
          <Lock aria-hidden="true" className="size-icon-sm shrink-0" />
          This conversation is closed. You can't send messages anymore.
        </p>
      )}
      {error && <FieldError id={errorId} message={error} />}
    </form>
  );
}
