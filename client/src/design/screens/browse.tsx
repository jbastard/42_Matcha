import { useState } from 'react';
import { CONVERSATIONS, MESSAGES, NOTIFICATIONS, NOW, TAGS } from '../../fixtures/people.ts';
import { CRUSHES_RECEIVED, DEFAULT_CRITERIA, LEA_DETAIL, MY_TAGS, NARROW_CRITERIA, SUGGESTIONS, VISITS } from '../../fixtures/screens.ts';
import { ActivityScreen, type ActivityTab } from '../../screens/ActivityScreen.tsx';
import { ConversationScreen } from '../../screens/ConversationScreen.tsx';
import { ConversationsScreen } from '../../screens/ConversationsScreen.tsx';
import { DiscoverScreen } from '../../screens/DiscoverScreen.tsx';
import { NotificationsScreen } from '../../screens/NotificationsScreen.tsx';
import { ProfileViewScreen } from '../../screens/ProfileViewScreen.tsx';
import { SearchScreen } from '../../screens/SearchScreen.tsx';
import type { ProfileDetailData, Sort } from '../../ui/types.ts';
import { noop, ScreenFrame, useScreenState, VISITORS } from '../ScreenFrame.tsx';

function useCriteriaForm() {
  const [query, setQuery] = useState('');
  const tagSuggestions = query === '' ? [] : TAGS.filter((tag) => tag.includes(query.toLowerCase())).slice(0, 10);
  return { onApply: noop, onReset: noop, tagSuggestions, onTagQueryChange: setQuery };
}

function useSort(initial: Sort) {
  const [sort, setSort] = useState<Sort>(initial);
  return { sort, onSortChange: setSort };
}

export function DiscoverPage() {
  const state = useScreenState('discover');
  const criteriaForm = useCriteriaForm();
  const sort = useSort(null);
  const ready = ['suggestions', 'criteria', 'nobody', 'narrow'].includes(state);
  return (
    <ScreenFrame slug="discover" visitor={VISITORS.complete}>
      <DiscoverScreen
        key={state === 'criteria' ? 'criteria-open' : 'criteria-closed'}
        status={state === 'loading' ? 'loading' : state === 'error' ? 'error' : 'ready'}
        profiles={ready && state !== 'nobody' && state !== 'narrow' ? SUGGESTIONS : []}
        criteria={state === 'narrow' || state === 'criteria' ? NARROW_CRITERIA : DEFAULT_CRITERIA}
        {...sort}
        criteriaForm={criteriaForm}
        criteriaOpen={state === 'criteria' ? true : undefined}
        onRetry={noop}
        onLoadMore={state === 'suggestions' ? noop : undefined}
      />
    </ScreenFrame>
  );
}

export function SearchPage() {
  const state = useScreenState('search');
  const criteriaForm = useCriteriaForm();
  const sort = useSort({ key: 'distance', order: 'asc' });
  const status = state === 'criteria' ? 'idle' : state === 'loading' ? 'loading' : state === 'error' ? 'error' : 'ready';
  return (
    <ScreenFrame slug="search" visitor={VISITORS.complete}>
      <SearchScreen
        status={status}
        profiles={state === 'results' ? SUGGESTIONS.slice(0, 4) : []}
        criteria={state === 'criteria' ? DEFAULT_CRITERIA : NARROW_CRITERIA}
        {...sort}
        criteriaForm={criteriaForm}
        onRetry={noop}
      />
    </ScreenFrame>
  );
}

const RELATIONS: Record<string, Pick<ProfileDetailData, 'relation' | 'conversationId'>> = {
  stranger: { relation: { crushedByMe: false, crushedMe: false, connected: false }, conversationId: null },
  admirer: { relation: { crushedByMe: false, crushedMe: true, connected: false }, conversationId: null },
  crushed: { relation: { crushedByMe: true, crushedMe: false, connected: false }, conversationId: null },
  connected: { relation: { crushedByMe: true, crushedMe: true, connected: true }, conversationId: 'c1' },
  mutual: { relation: { crushedByMe: true, crushedMe: true, connected: true }, conversationId: 'c1' },
  pictureless: { relation: { crushedByMe: false, crushedMe: true, connected: false }, conversationId: null },
};

export function ProfilePage() {
  const state = useScreenState('profile');
  return (
    <ScreenFrame slug="profile" visitor={VISITORS.complete}>
      {state === 'loading' || state === 'unavailable' ? (
        <ProfileViewScreen status={state} />
      ) : (
        <ProfileViewScreen
          status="ready"
          profile={{ ...LEA_DETAIL, ...(RELATIONS[state] ?? RELATIONS.stranger), online: state === 'connected' }}
          myTags={MY_TAGS}
          hasProfilePicture={state !== 'pictureless'}
          justConnected={state === 'mutual'}
          onCrush={noop}
          onUncrush={noop}
          onBlock={noop}
          onFakeReport={noop}
        />
      )}
    </ScreenFrame>
  );
}

export function ActivityPage() {
  const state = useScreenState('activity');
  const [tab, setTab] = useState<ActivityTab>(state === 'crushes' ? 'crushes' : 'visitors');
  const status = state === 'loading' ? 'loading' : 'ready';
  const empty = state === 'empty';
  return (
    <ScreenFrame slug="activity" visitor={VISITORS.complete}>
      <ActivityScreen
        key={state}
        tab={tab}
        onTabChange={setTab}
        visitors={{ status, entries: empty ? [] : VISITS, onLoadMore: empty ? undefined : noop }}
        crushes={{ status, entries: empty ? [] : CRUSHES_RECEIVED }}
        now={NOW}
      />
    </ScreenFrame>
  );
}

export function ConversationsPage() {
  const state = useScreenState('conversations');
  return (
    <ScreenFrame slug="conversations" visitor={VISITORS.complete}>
      <ConversationsScreen
        status={state === 'loading' ? 'loading' : state === 'error' ? 'error' : 'ready'}
        conversations={state === 'list' ? CONVERSATIONS : []}
        onRetry={noop}
        now={NOW}
      />
    </ScreenFrame>
  );
}

export function ConversationPage() {
  const state = useScreenState('conversation');
  const [draft, setDraft] = useState('');
  return (
    <ScreenFrame slug="conversation" visitor={VISITORS.complete}>
      {state === 'loading' ? (
        <ConversationScreen status="loading" />
      ) : (
        <ConversationScreen
          status="ready"
          other={{ ...LEA_DETAIL, online: state === 'open' }}
          open={state === 'open'}
          messages={MESSAGES}
          draft={draft}
          onDraftChange={setDraft}
          onSend={noop}
          onLoadEarlier={state === 'open' ? noop : undefined}
        />
      )}
    </ScreenFrame>
  );
}

export function NotificationsPage() {
  const state = useScreenState('notifications');
  return (
    <ScreenFrame slug="notifications" visitor={VISITORS.complete}>
      <NotificationsScreen
        status={state === 'loading' ? 'loading' : 'ready'}
        notifications={state === 'list' ? NOTIFICATIONS : []}
        onLoadMore={state === 'list' ? noop : undefined}
        now={NOW}
      />
    </ScreenFrame>
  );
}
