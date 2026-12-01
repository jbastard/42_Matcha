import { ButtonLink } from '../ui/Button.tsx';
import { InlineAlert } from '../ui/InlineAlert.tsx';
import { AuthPanel, PendingNotice } from './parts.tsx';

export type TokenStatus = 'pending' | 'done' | 'invalid';

export function EmailVerificationScreen({ status }: { status: TokenStatus }) {
  return (
    <AuthPanel title="Email verification">
      {status === 'pending' && <PendingNotice label="Verifying your email..." />}
      {status === 'done' && (
        <>
          <InlineAlert tone="success" title="Email verified">
            You can log in now.
          </InlineAlert>
          <ButtonLink to="/login">Log in</ButtonLink>
        </>
      )}
      {status === 'invalid' && (
        <>
          <InlineAlert tone="danger" title="This link no longer works">
            It is invalid, already used or more than 24 hours old. Log in with your username and password to get a new
            one.
          </InlineAlert>
          <ButtonLink to="/login" variant="secondary">
            Log in
          </ButtonLink>
        </>
      )}
    </AuthPanel>
  );
}
