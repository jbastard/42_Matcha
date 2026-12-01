import { useState, type FormEvent } from 'react';
import { Button } from '../ui/Button.tsx';
import { FormErrorBanner } from '../ui/FormErrorBanner.tsx';
import { InlineAlert } from '../ui/InlineAlert.tsx';
import { PasswordField } from '../ui/PasswordField.tsx';
import { TextField } from '../ui/TextField.tsx';
import { TextLink } from '../ui/TextLink.tsx';
import { AuthPanel } from './parts.tsx';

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

export function LogInScreen({ onSubmit, onResend, submitting = false, outcome, initialValues = { username: '', password: '' } }: LogInScreenProps) {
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
    </AuthPanel>
  );
}
