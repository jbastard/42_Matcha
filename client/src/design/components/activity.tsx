import { useState } from 'react';
import { CONVERSATIONS, HUGO, KARIM, LEA, MESSAGES, NOOR, NOTIFICATIONS, NOW, minutesAgo } from '../../fixtures/people.ts';
import { ConversationRow } from '../../ui/ConversationRow.tsx';
import { MessageBubble } from '../../ui/MessageBubble.tsx';
import { MessageComposer } from '../../ui/MessageComposer.tsx';
import { NotificationRow } from '../../ui/NotificationRow.tsx';
import { ProfileListRow } from '../../ui/ProfileListRow.tsx';
import { ShowcasePage, Specimen } from '../ShowcasePage.tsx';

export function ProfileListRowPage() {
  return (
    <ShowcasePage slug="profile-list-row">
      <Specimen title="Visitors" layout="list">
        <ProfileListRow profile={LEA} to={`/profiles/${LEA.id}`} event="visited" at={minutesAgo(12)} now={NOW} />
        <ProfileListRow profile={HUGO} to={`/profiles/${HUGO.id}`} event="visited" at={minutesAgo(60 * 26)} now={NOW} />
      </Specimen>
      <Specimen title="Crushes received" layout="list">
        <ProfileListRow profile={NOOR} to={`/profiles/${NOOR.id}`} event="crushed" at={minutesAgo(90)} now={NOW} />
        <ProfileListRow profile={KARIM} to={`/profiles/${KARIM.id}`} event="crushed" at={minutesAgo(60 * 24 * 9)} now={NOW} />
      </Specimen>
    </ShowcasePage>
  );
}

export function ConversationRowPage() {
  return (
    <ShowcasePage slug="conversation-row">
      <Specimen title="Unread, read, no message yet" layout="list">
        {CONVERSATIONS.map((conversation) => (
          <ConversationRow key={conversation.id} conversation={conversation} to={`/chat/${conversation.id}`} now={NOW} />
        ))}
      </Specimen>
    </ShowcasePage>
  );
}

export function MessageBubblePage() {
  return (
    <ShowcasePage slug="message-bubble">
      <Specimen title="Mine and theirs" layout="column">
        {MESSAGES.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
      </Specimen>
    </ShowcasePage>
  );
}

export function MessageComposerPage() {
  const [value, setValue] = useState('');
  const [draft, setDraft] = useState('See you at the jetty at 10?');
  return (
    <ShowcasePage slug="message-composer">
      <Specimen title="Empty" layout="column">
        <MessageComposer value={value} onChange={setValue} onSend={() => setValue('')} />
      </Specimen>
      <Specimen title="With a draft, sending" layout="column">
        <MessageComposer value={draft} onChange={setDraft} onSend={() => {}} sending />
      </Specimen>
      <Specimen title="Send failed" layout="column">
        <MessageComposer value={draft} onChange={setDraft} onSend={() => {}} error="Slow down a little: you can send 30 messages a minute." />
      </Specimen>
      <Specimen title="Conversation closed" layout="column">
        <MessageComposer value="" onChange={setValue} onSend={() => {}} closed />
      </Specimen>
    </ShowcasePage>
  );
}

export function NotificationRowPage() {
  return (
    <ShowcasePage slug="notification-row">
      <Specimen title="Every type, unread then read" layout="list">
        {NOTIFICATIONS.map((notification) => (
          <NotificationRow key={notification.id} notification={notification} to={`/profiles/${notification.actor.id}`} now={NOW} />
        ))}
      </Specimen>
    </ShowcasePage>
  );
}
