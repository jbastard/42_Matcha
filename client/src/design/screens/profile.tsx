import { useState } from 'react';
import { TAGS } from '../../fixtures/people.ts';
import { BLOCKED_USERS, LOCATION_CANDIDATES, MY_ACCOUNT, NEW_ACCOUNT } from '../../fixtures/screens.ts';
import { MyProfileScreen } from '../../screens/MyProfileScreen.tsx';
import { OnboardingScreen, type OnboardingStep } from '../../screens/OnboardingScreen.tsx';
import { SettingsScreen } from '../../screens/SettingsScreen.tsx';
import type { MeData } from '../../ui/types.ts';
import { noop, ScreenFrame, useScreenState, VISITORS } from '../ScreenFrame.tsx';

function useTagSuggestions() {
  const [query, setQuery] = useState('');
  const suggestions = query === '' ? [] : TAGS.filter((tag) => tag.includes(query.toLowerCase())).slice(0, 10);
  return { suggestions, onQueryChange: setQuery };
}

const PHOTO_CALLBACKS = { onUpload: noop, onDelete: noop, onChooseProfilePicture: noop };

const ONBOARDING_STEP: Record<string, OnboardingStep> = { about: 1, tags: 2, photos: 3, location: 4, refused: 4, places: 4 };

function onboardingAccount(step: OnboardingStep): MeData {
  if (step === 1) return NEW_ACCOUNT;
  const profile = { ...MY_ACCOUNT.profile, location: null };
  if (step === 2) return { ...NEW_ACCOUNT, profile: { ...profile, tags: [], photos: [] } };
  if (step === 3) return { ...NEW_ACCOUNT, profile: { ...profile, photos: profile.photos.slice(0, 1) } };
  return { ...NEW_ACCOUNT, profile };
}

export function OnboardingPage() {
  const state = useScreenState('onboarding');
  const step = ONBOARDING_STEP[state] ?? 1;
  const tags = useTagSuggestions();
  return (
    <ScreenFrame slug="onboarding" visitor={VISITORS.incomplete} onboardingGate={state === 'about'}>
      <OnboardingScreen
        key={state}
        step={step}
        me={onboardingAccount(step)}
        onBack={noop}
        onSaveAbout={noop}
        onSaveTags={noop}
        onContinueFromPhotos={noop}
        onFinish={noop}
        tagSuggestions={tags.suggestions}
        onTagQueryChange={tags.onQueryChange}
        photos={PHOTO_CALLBACKS}
        location={{
          onUseDevice: noop,
          onSearch: noop,
          onPick: noop,
          deviceRefused: state === 'refused' || state === 'places',
          candidates: state === 'places' ? LOCATION_CANDIDATES : null,
          initialQuery: state === 'places' ? 'Le Havre' : '',
        }}
      />
    </ScreenFrame>
  );
}

export function MyProfilePage() {
  const state = useScreenState('me');
  const tags = useTagSuggestions();
  return (
    <ScreenFrame slug="me" visitor={VISITORS.complete}>
      <MyProfileScreen
        key={state}
        me={MY_ACCOUNT}
        onSave={noop}
        saving={state === 'saving'}
        saved={state === 'saved'}
        errors={
          state === 'errors'
            ? { birthDate: 'You must be 18 or older.', biography: 'Write 500 characters at most.', tags: 'Keep at most 10 Interest Tags.' }
            : undefined
        }
        tagSuggestions={tags.suggestions}
        onTagQueryChange={tags.onQueryChange}
        photos={PHOTO_CALLBACKS}
        location={{ onUseDevice: noop, onSearch: noop, onPick: noop }}
      />
    </ScreenFrame>
  );
}

function settingsAccount(state: string): MeData {
  if (state === 'pending') return { ...MY_ACCOUNT, pendingEmail: 'sam.kowalski@example.com' };
  if (state === 'passwordless') return { ...MY_ACCOUNT, hasPassword: false };
  return MY_ACCOUNT;
}

export function SettingsPage() {
  const state = useScreenState('settings');
  return (
    <ScreenFrame slug="settings" visitor={VISITORS.complete}>
      <SettingsScreen
        key={state}
        me={settingsAccount(state)}
        account={{ onSubmit: noop }}
        emailChange={{ onSubmit: noop, onCancelPending: noop }}
        passwordChange={{ onSubmit: noop }}
        blocked={{ users: state === 'unblocked' ? [] : BLOCKED_USERS, onUnblock: noop }}
        deletion={{ onSubmit: noop, defaultOpen: state === 'deleting' }}
      />
    </ScreenFrame>
  );
}
