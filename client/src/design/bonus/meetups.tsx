import { useState } from 'react';
import { MESSAGES, NOTIFICATIONS, NOW, refOf, LEA, KARIM, minutesAgo } from '../../fixtures/people.ts';
import { MEETUP_ACCEPTED, MEETUP_RECEIVED, MEETUP_SENT, PAST_MEETUPS, PLACE_CANDIDATES, UPCOMING_MEETUPS } from '../../fixtures/bonus.ts';
import { CRUSHES_RECEIVED, LEA_DETAIL, MY_TAGS, VISITS } from '../../fixtures/screens.ts';
import { ActivityScreen, type ActivityTab } from '../../screens/ActivityScreen.tsx';
import { ConversationScreen } from '../../screens/ConversationScreen.tsx';
import { MeetupProposalDialog } from '../../screens/MeetupProposalDialog.tsx';
import { MeetupsTab } from '../../screens/MeetupsTab.tsx';
import { NotificationsScreen } from '../../screens/NotificationsScreen.tsx';
import { ProfileViewScreen } from '../../screens/ProfileViewScreen.tsx';
import { ButtonLink } from '../../ui/Button.tsx';
import { MeetupCard } from '../../ui/meetup.tsx';
import type { MeetupData, NotificationData } from '../../ui/types.ts';
import { noop, ScreenFrame, useScreenState, VISITORS } from '../ScreenFrame.tsx';

const CONNECTED_LEA = {
  ...LEA_DETAIL,
  online: true,
  relation: { crushedByMe: true, crushedMe: true, connected: true },
  conversationId: 'c1',
};

function proposal(otherName: string, state = 'empty') {
  return (
    <MeetupProposalDialog
      key={state}
      otherName={otherName}
      onSearch={noop}
      onSubmit={noop}
      candidates={state === 'empty' ? null : PLACE_CANDIDATES}
      initial={state === 'empty' ? {} : { query: 'cafe', place: PLACE_CANDIDATES[0], startsAt: state === 'errors' ? '2026-11-30T18:30' : '2026-12-03T17:00' }}
      errors={state === 'errors' ? { startsAt: 'Pick a time at least one hour from now.' } : undefined}
      formError={state === 'errors' ? 'You already have an open Meetup with Lea. Cancel it before proposing another.' : undefined}
      defaultOpen={state !== 'closed'}
      tiles={false}
    />
  );
}

export function ProposalPage() {
  const state = useScreenState('proposal');
  return (
    <ScreenFrame slug="proposal" visitor={VISITORS.complete} bonus>
      <ProfileViewScreen
        status="ready"
        profile={CONNECTED_LEA}
        myTags={MY_TAGS}
        hasProfilePicture
        onCrush={noop}
        onUncrush={noop}
        onBlock={noop}
        onFakeReport={noop}
        meetupAction={proposal(LEA.firstName, state)}
      />
    </ScreenFrame>
  );
}

const CARDS: Record<string, MeetupData | null> = { sent: MEETUP_SENT, received: MEETUP_RECEIVED, accepted: MEETUP_ACCEPTED, none: null };

export function MeetupChatPage() {
  const state = useScreenState('meetupchat');
  const [draft, setDraft] = useState('');
  const meetup = CARDS[state] ?? null;
  return (
    <ScreenFrame slug="meetupchat" visitor={VISITORS.complete} bonus>
      <ConversationScreen
        status="ready"
        other={CONNECTED_LEA}
        open
        messages={MESSAGES}
        draft={draft}
        onDraftChange={setDraft}
        onSend={noop}
        headerActions={meetup ? undefined : proposal(LEA.firstName, 'closed')}
        pinned={meetup && <MeetupCard meetup={meetup} onAccept={noop} onDecline={noop} onCancel={noop} tiles={false} />}
      />
    </ScreenFrame>
  );
}

export function MeetupProfilePage() {
  const state = useScreenState('meetupprofile');
  return (
    <ScreenFrame slug="meetupprofile" visitor={VISITORS.complete} bonus>
      <ProfileViewScreen
        status="ready"
        profile={CONNECTED_LEA}
        myTags={MY_TAGS}
        hasProfilePicture
        onCrush={noop}
        onUncrush={noop}
        onBlock={noop}
        onFakeReport={noop}
        meetupAction={
          state === 'open' ? (
            <ButtonLink to="/chat/c1" variant="secondary">
              See Meetup
            </ButtonLink>
          ) : (
            proposal(LEA.firstName, 'closed')
          )
        }
      />
    </ScreenFrame>
  );
}

export function MeetupTabPage() {
  const state = useScreenState('meetuptab');
  const [tab, setTab] = useState<ActivityTab>('meetups');
  return (
    <ScreenFrame slug="meetuptab" visitor={VISITORS.complete} bonus>
      <ActivityScreen
        tab={tab}
        onTabChange={setTab}
        visitors={{ status: 'ready', entries: VISITS }}
        crushes={{ status: 'ready', entries: CRUSHES_RECEIVED }}
        meetups={
          <MeetupsTab
            status={state === 'loading' ? 'loading' : 'ready'}
            upcoming={state === 'lists' ? UPCOMING_MEETUPS : []}
            past={state === 'lists' ? PAST_MEETUPS : []}
            onLoadMorePast={state === 'lists' ? noop : undefined}
          />
        }
        now={NOW}
      />
    </ScreenFrame>
  );
}

const BONUS_NOTIFICATIONS: NotificationData[] = [
  { id: 'b1', type: 'meetup_proposed', actor: refOf(LEA), createdAt: minutesAgo(2), read: false },
  { id: 'b2', type: 'call_missed', actor: refOf(KARIM), createdAt: minutesAgo(15), read: false },
  { id: 'b3', type: 'meetup_accepted', actor: refOf(KARIM), createdAt: minutesAgo(60), read: true },
  { id: 'b4', type: 'meetup_declined', actor: refOf(LEA), createdAt: minutesAgo(60 * 6), read: true },
  { id: 'b5', type: 'meetup_cancelled', actor: refOf(KARIM), createdAt: minutesAgo(60 * 26), read: true },
  ...NOTIFICATIONS.slice(0, 2),
];

const CONVERSATION_OF: Record<string, string> = { [LEA.id]: 'c1', [KARIM.id]: 'c2' };

export function MeetupNotesPage() {
  return (
    <ScreenFrame slug="meetupnotes" visitor={VISITORS.complete} bonus>
      <NotificationsScreen
        status="ready"
        notifications={BONUS_NOTIFICATIONS}
        now={NOW}
        linkOf={(notification) =>
          notification.type.startsWith('meetup_') || notification.type === 'call_missed'
            ? `/chat/${CONVERSATION_OF[notification.actor.id] ?? 'c1'}`
            : `/profiles/${notification.actor.id}`
        }
      />
    </ScreenFrame>
  );
}
