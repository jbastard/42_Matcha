import { ButtonLink } from '../ui/Button.tsx';
import { InlineAlert } from '../ui/InlineAlert.tsx';
import { AuthPanel, PendingNotice } from './parts.tsx';

export type ConfirmEmailStatus = 'pending' | 'done' | 'invalid' | 'taken';

export function ConfirmEmailScreen({ status, email }: { status: ConfirmEmailStatus; email?: string }) {
  return (
    <AuthPanel title="Confirm your new email">
      {status === 'pending' && <PendingNotice label="Confirming your new address..." />}
      {status === 'done' && (
        <>
          <InlineAlert tone="success" title="Email changed">
            {email ? `Your email is now ${email}.` : 'Your new email is confirmed.'} We let your old address know.
          </InlineAlert>
          <ButtonLink to="/settings">Go to Settings</ButtonLink>
        </>
      )}
      {status === 'invalid' && (
        <>
          <InlineAlert tone="danger" title="This link no longer works">
            It is invalid, already used, replaced by a newer request or more than 24 hours old. Your email has not
            changed.
          </InlineAlert>
          <ButtonLink to="/settings" variant="secondary">
            Go to Settings
          </ButtonLink>
        </>
      )}
      {status === 'taken' && (
        <>
          <InlineAlert tone="danger" title="This address is taken">
            Another user started using it in the meantime. Your email has not changed; you can pick another one in
            Settings.
          </InlineAlert>
          <ButtonLink to="/settings" variant="secondary">
            Go to Settings
          </ButtonLink>
        </>
      )}
    </AuthPanel>
  );
}
