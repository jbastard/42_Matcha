import { useState } from 'react';
import { MY_PHOTOS, PHOTOS } from '../../fixtures/people.ts';
import { BLOCKED_USERS, MY_ACCOUNT } from '../../fixtures/screens.ts';
import { CompleteSignUpScreen } from '../../screens/CompleteSignUpScreen.tsx';
import { LogInScreen, type OAuthProps } from '../../screens/LogInScreen.tsx';
import { SettingsScreen, type LinkedAccount } from '../../screens/SettingsScreen.tsx';
import { SignUpScreen } from '../../screens/SignUpScreen.tsx';
import { Gallery } from '../../ui/Gallery.tsx';
import type { OAuthErrorCode } from '../../ui/oauth.tsx';
import { PhotoEditor } from '../../ui/PhotoEditor.tsx';
import type { MeData, Photo, Provider } from '../../ui/types.ts';
import { noop, ScreenFrame, useScreenState, VISITORS } from '../ScreenFrame.tsx';

const PROVIDERS: Provider[] = ['42', 'github'];

const FULL_PHOTOS: Photo[] = [
  ...MY_PHOTOS,
  { id: 'p4', url: PHOTOS.noor, isProfilePicture: false },
  { id: 'p5', url: PHOTOS.amara, isProfilePicture: false },
];

export function GalleryPage() {
  const state = useScreenState('gallery');
  const [photos, setPhotos] = useState(state === 'full' ? FULL_PHOTOS : MY_PHOTOS);
  const [editing, setEditing] = useState(state === 'editor');

  function reorder(ids: string[]) {
    const picture = photos.filter((photo) => photo.isProfilePicture);
    setPhotos([...picture, ...ids.map((id) => photos.find((photo) => photo.id === id)).filter((photo): photo is Photo => photo !== undefined)]);
  }

  return (
    <ScreenFrame slug="gallery" visitor={VISITORS.complete} bonus>
      <div key={state} className="mx-auto flex w-full max-w-prose flex-col gap-md">
        <h1 className="text-title">Photos</h1>
        <div className="rounded-card bg-surface p-xs shadow-card">
          <Gallery
            photos={photos}
            headingLevel={2}
            onAddFiles={() => setEditing(true)}
            onReorder={reorder}
            onDelete={(id) => setPhotos(photos.filter((photo) => photo.id !== id))}
            onChooseProfilePicture={(id) => setPhotos(photos.map((photo) => ({ ...photo, isProfilePicture: photo.id === id })))}
            messages={
              state === 'rejected'
                ? ['holiday.heic is not a JPEG, PNG or WebP image.', 'beach.png is over 10 MB.', 'Only 2 more photos fit: pier.jpg was left out.']
                : undefined
            }
          />
        </div>
        {editing && (
          <PhotoEditor
            imageUrl={PHOTOS.lea}
            fileName="sunset.jpg"
            queueLabel="1 of 2"
            onSave={() => setEditing(false)}
            onUseAsIs={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
        )}
      </div>
    </ScreenFrame>
  );
}

const LOGIN_ERRORS: Record<string, OAuthErrorCode | undefined> = {
  unverified: 'email_not_verified',
  cancelled: 'cancelled',
  expired: 'expired',
  unavailable: 'provider_unavailable',
};

export function OAuthLogInPage() {
  const state = useScreenState('oauthlogin');
  const oauth: OAuthProps = { providers: PROVIDERS, onContinue: noop, error: LOGIN_ERRORS[state], onResend: noop };
  return (
    <ScreenFrame slug="oauthlogin" visitor={VISITORS.loggedOut} bonus>
      <LogInScreen key={state} onSubmit={noop} onResend={noop} oauth={oauth} />
    </ScreenFrame>
  );
}

export function OAuthSignUpPage() {
  return (
    <ScreenFrame slug="oauthsignup" visitor={VISITORS.loggedOut} bonus>
      <SignUpScreen onSubmit={noop} oauth={{ providers: PROVIDERS, onContinue: noop }} />
    </ScreenFrame>
  );
}

export function CompletionPage() {
  const state = useScreenState('completion');
  return (
    <ScreenFrame slug="completion" visitor={VISITORS.loggedOut} bonus>
      {state === 'expired' && <CompleteSignUpScreen status="expired" />}
      {state === 'sent' && <CompleteSignUpScreen status="sent" email="sam.k@student.42.fr" />}
      {(state === 'form' || state === 'errors') && (
        <CompleteSignUpScreen
          key={state}
          status="form"
          provider="42"
          initialValues={{ email: 'sam.k@student.42.fr', username: state === 'errors' ? 'sk' : 'sam_k', firstName: 'Sam', lastName: 'Kowalski' }}
          onSubmit={noop}
          errors={state === 'errors' ? { username: 'Use 3 to 20 lowercase letters, digits or underscores.' } : undefined}
          formError={state === 'errors' ? 'This email is already used. Log in to that account and link 42 from Settings.' : undefined}
        />
      )}
    </ScreenFrame>
  );
}

const LINKED: Record<string, { me: MeData; accounts: LinkedAccount[]; error?: OAuthErrorCode; justLinked?: Provider }> = {
  mixed: { me: MY_ACCOUNT, accounts: [{ provider: '42', login: 'skowalsk' }, { provider: 'github', login: null }], justLinked: '42' },
  linked: { me: MY_ACCOUNT, accounts: [{ provider: '42', login: 'skowalsk' }, { provider: 'github', login: 'samk-dev' }] },
  passwordless: { me: { ...MY_ACCOUNT, hasPassword: false }, accounts: [{ provider: '42', login: 'skowalsk' }, { provider: 'github', login: null }] },
  taken: { me: MY_ACCOUNT, accounts: [{ provider: '42', login: null }, { provider: 'github', login: null }], error: 'identity_taken' },
};

export function LinkedPage() {
  const state = useScreenState('linked');
  const { me, accounts, error, justLinked } = LINKED[state] ?? LINKED.mixed;
  return (
    <ScreenFrame slug="linked" visitor={VISITORS.complete} bonus>
      <SettingsScreen
        key={state}
        me={me}
        account={{ onSubmit: noop }}
        emailChange={{ onSubmit: noop, onCancelPending: noop }}
        passwordChange={{ onSubmit: noop }}
        blocked={{ users: BLOCKED_USERS, onUnblock: noop }}
        deletion={{ onSubmit: noop }}
        linkedAccounts={{ accounts, onLink: noop, onUnlink: noop, error, justLinked }}
      />
    </ScreenFrame>
  );
}
