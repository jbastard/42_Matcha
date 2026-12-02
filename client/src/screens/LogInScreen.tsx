import { useState, type FormEvent } from 'react';
import { Button } from '../ui/Button.tsx';
import { FormErrorBanner } from '../ui/FormErrorBanner.tsx';
import { InlineAlert } from '../ui/InlineAlert.tsx';
import { PasswordField } from '../ui/PasswordField.tsx';
import { TextField } from '../ui/TextField.tsx';
import { TextLink } from '../ui/TextLink.tsx';
import { type OAuthErrorCode, oauthErrorText, ProviderButtons } from '../ui/oauth.tsx';
import type { Provider } from '../ui/types.ts';
import { AuthPanel } from './parts.tsx';

export type OAuthProps = {
  providers: Provider[];
  onContinue: (provider: Provider) => void;
  pending?: Provider;
  error?: OAuthErrorCode;
  onResend?: () => void;
  resend?: 'idle' | 'sending' | 'sent';
};

function OAuthError({ error, onResend, resend = 'idle' }: OAuthProps) {
  if (!error) return null;
  if (error === 'email_not_verified' && resend === 'sent') {
    return (
      <InlineAlert tone="success" title="Link sent">
        Check your inbox to verify your email, then log in.
      </InlineAlert>
    );
  }
  if (error === 'email_not_verified') {
    return (
      <InlineAlert
        tone="warning"
        title="Email not verified"
        action={
          onResend && (
            <Button variant="secondary" size="sm" loading={resend === 'sending'} onClick={onResend}>
              Resend the link
            </Button>
          )
        }
      >
        {oauthErrorText(error)}
      </InlineAlert>
    );
  }
  return <FormErrorBanner message={oauthErrorText(error)} />;
}

export type LogInValues = { username: string; password: string };

export type LogInOutcome =
  | { kind: 'invalid-credentials' }
  | { kind: 'unverified'; resend: 'idle' | 'sending' | 'sent' }
  | { kind: 'rate-limited'; retryAfterMinutes: number };

type LogInScreenProps = {
  onSubmit: (values: LogInValues) => void;
  onResend: (values: LogInValues) => void;
  submitting?: boolean;
  outcome?: LogInOutcome;
  initialValues?: LogInValues;
  oauth?: OAuthProps;
};

function minutes(count: number): string {
  return count === 1 ? '1 minute' : `${count} minutes`;
}

function Outcome({ outcome, onResend }: { outcome: LogInOutcome; onResend: () => void }) {
  if (outcome.kind === 'invalid-credentials') return <FormErrorBanner message="Wrong username or password." />;
  if (outcome.kind === 'rate-limited') {
    return <FormErrorBanner message={`Too many attempts. Try again in ${minutes(outcome.retryAfterMinutes)}.`} />;
  }
  if (outcome.resend === 'sent') {
    return (
      <InlineAlert tone="success" title="Link sent">
        Check your inbox to verify your email, then log in.
      </InlineAlert>
    );
  }
  return (
    <InlineAlert
      tone="warning"
      title="Email not verified"
      action={
        <Button variant="secondary" size="sm" loading={outcome.resend === 'sending'} onClick={onResend}>
          Send a new link
        </Button>
      }
    >
      Check your inbox to verify your email, then log in.
    </InlineAlert>
  );
}

export function LogInScreen({ onSubmit, onResend, submitting = false, outcome, initialValues = { username: '', password: '' }, oauth }: LogInScreenProps) {
  const [values, setValues] = useState(initialValues);

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(values);
  }

  return (
    <AuthPanel
      title="Log in"
      footer={
        <>
          <TextLink to="/forgot-password">Forgot your password?</TextLink>
          <p>
            New here? <TextLink to="/register">Sign up</TextLink>
          </p>
        </>
      }
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-sm">
        {oauth && <OAuthError {...oauth} />}
        {outcome && <Outcome outcome={outcome} onResend={() => onResend(values)} />}
        <TextField
          label="Username"
          autoComplete="username"
          value={values.username}
          onChange={(username) => setValues({ ...values, username })}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          value={values.password}
          onChange={(password) => setValues({ ...values, password })}
        />
        <Button type="submit" loading={submitting}>
          Log in
        </Button>
      </form>
      {oauth && <ProviderButtons providers={oauth.providers} onContinue={oauth.onContinue} pending={oauth.pending} />}
    </AuthPanel>
  );
}
