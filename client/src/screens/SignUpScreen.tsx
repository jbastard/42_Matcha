import { MailCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '../ui/Button.tsx';
import { FormErrorBanner } from '../ui/FormErrorBanner.tsx';
import { InlineAlert } from '../ui/InlineAlert.tsx';
import { PasswordField } from '../ui/PasswordField.tsx';
import { PasswordStrength } from '../ui/PasswordStrength.tsx';
import { TextField } from '../ui/TextField.tsx';
import { TextLink } from '../ui/TextLink.tsx';
import type { FieldErrors } from '../ui/types.ts';
import { ProviderButtons } from '../ui/oauth.tsx';
import type { OAuthProps } from './LogInScreen.tsx';
import { AuthPanel } from './parts.tsx';

export type SignUpValues = { email: string; username: string; firstName: string; lastName: string; password: string };

type SignUpScreenProps = {
  onSubmit: (values: SignUpValues) => void;
  submitting?: boolean;
  errors?: FieldErrors<keyof SignUpValues>;
  formError?: string;
  sentTo?: string;
  initialValues?: SignUpValues;
  oauth?: Pick<OAuthProps, 'providers' | 'onContinue' | 'pending'>;
};

const EMPTY: SignUpValues = { email: '', username: '', firstName: '', lastName: '', password: '' };

export function SignUpScreen({ onSubmit, submitting = false, errors = {}, formError, sentTo, initialValues = EMPTY, oauth }: SignUpScreenProps) {
  const [values, setValues] = useState(initialValues);

  if (sentTo) {
    return (
      <AuthPanel title="Check your inbox" footer={<TextLink to="/login">Back to Log in</TextLink>}>
        <InlineAlert tone="success" title="Almost done">
          We sent a link to {sentTo}. Open it to verify your email, then log in.
        </InlineAlert>
        <p className="flex items-start gap-2xs text-small text-text-muted">
          <MailCheck aria-hidden="true" className="size-icon shrink-0" />
          The link works for 24 hours. Nothing there? Check your spam folder.
        </p>
      </AuthPanel>
    );
  }

  function set(field: keyof SignUpValues) {
    return (value: string) => setValues({ ...values, [field]: value });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(values);
  }

  return (
    <AuthPanel
      title="Sign up"
      intro="Five fields and you are in. Your profile comes right after."
      footer={
        <p>
          Already have a username? <TextLink to="/login">Log in</TextLink>
        </p>
      }
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-sm">
        {formError && <FormErrorBanner message={formError} />}
        <TextField label="Email" type="email" autoComplete="email" value={values.email} onChange={set('email')} error={errors.email} />
        <TextField
          label="Username"
          autoComplete="username"
          hint="3 to 20 characters: lowercase letters, digits and underscores. It never changes."
          value={values.username}
          onChange={set('username')}
          error={errors.username}
        />
        <div className="grid gap-sm md:grid-cols-2">
          <TextField label="First name" autoComplete="given-name" value={values.firstName} onChange={set('firstName')} error={errors.firstName} />
          <TextField label="Last name" autoComplete="family-name" value={values.lastName} onChange={set('lastName')} error={errors.lastName} />
        </div>
        <PasswordField label="Password" autoComplete="new-password" value={values.password} onChange={set('password')} error={errors.password} />
        <PasswordStrength password={values.password} />
        <Button type="submit" loading={submitting}>
          Sign up
        </Button>
      </form>
      {oauth && <ProviderButtons {...oauth} />}
    </AuthPanel>
  );
}
