import { useState, type FormEvent } from 'react';
import { Button } from '../ui/Button.tsx';
import { FormErrorBanner } from '../ui/FormErrorBanner.tsx';
import { InlineAlert } from '../ui/InlineAlert.tsx';
import { TextField } from '../ui/TextField.tsx';
import { TextLink } from '../ui/TextLink.tsx';
import { AuthPanel } from './parts.tsx';

type ForgotPasswordScreenProps = {
  onSubmit: (email: string) => void;
  submitting?: boolean;
  sent?: boolean;
  error?: string;
  formError?: string;
  initialEmail?: string;
};

export function ForgotPasswordScreen({ onSubmit, submitting = false, sent = false, error, formError, initialEmail = '' }: ForgotPasswordScreenProps) {
  const [email, setEmail] = useState(initialEmail);

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(email);
  }

  return (
    <AuthPanel
      title="Forgot your password?"
      intro={sent ? undefined : 'Enter your email and we will send you a link to choose a new one.'}
      footer={<TextLink to="/login">Back to Log in</TextLink>}
    >
      {sent ? (
        <InlineAlert tone="success" title="Check your inbox">
          If this address belongs to a Matcha user, a link to reset the password is on its way. It works for one hour.
        </InlineAlert>
      ) : (
        <form noValidate onSubmit={submit} className="flex flex-col gap-sm">
          {formError && <FormErrorBanner message={formError} />}
          <TextField label="Email" type="email" autoComplete="email" value={email} onChange={setEmail} error={error} />
          <Button type="submit" loading={submitting}>
            Send the link
          </Button>
        </form>
      )}
    </AuthPanel>
  );
}
