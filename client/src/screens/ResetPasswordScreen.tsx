import { useState, type FormEvent } from 'react';
import { Button, ButtonLink } from '../ui/Button.tsx';
import { InlineAlert } from '../ui/InlineAlert.tsx';
import { PasswordField } from '../ui/PasswordField.tsx';
import { PasswordStrength } from '../ui/PasswordStrength.tsx';
import { TextLink } from '../ui/TextLink.tsx';
import { AuthPanel } from './parts.tsx';

type ResetPasswordScreenProps = {
  status: 'form' | 'done' | 'invalid';
  onSubmit: (password: string) => void;
  submitting?: boolean;
  error?: string;
  initialPassword?: string;
};

export function ResetPasswordScreen({ status, onSubmit, submitting = false, error, initialPassword = '' }: ResetPasswordScreenProps) {
  const [password, setPassword] = useState(initialPassword);

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(password);
  }

  if (status === 'done') {
    return (
      <AuthPanel title="Password changed">
        <InlineAlert tone="success">Your new password is set and your other sessions are closed. Log in with it.</InlineAlert>
        <ButtonLink to="/login">Log in</ButtonLink>
      </AuthPanel>
    );
  }

  if (status === 'invalid') {
    return (
      <AuthPanel title="Reset your password" footer={<TextLink to="/login">Back to Log in</TextLink>}>
        <InlineAlert tone="danger" title="This link no longer works">
          It is invalid, already used or more than one hour old. Ask for a new one.
        </InlineAlert>
        <ButtonLink to="/forgot-password" variant="secondary">
          Get a new link
        </ButtonLink>
      </AuthPanel>
    );
  }

  return (
    <AuthPanel title="Choose a new password">
      <form noValidate onSubmit={submit} className="flex flex-col gap-sm">
        <PasswordField label="New password" autoComplete="new-password" value={password} onChange={setPassword} error={error} />
        <PasswordStrength password={password} />
        <Button type="submit" loading={submitting}>
          Save the password
        </Button>
      </form>
    </AuthPanel>
  );
}
