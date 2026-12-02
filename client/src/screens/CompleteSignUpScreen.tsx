import { useState, type FormEvent } from 'react';
import { Button, ButtonLink } from '../ui/Button.tsx';
import { FormErrorBanner } from '../ui/FormErrorBanner.tsx';
import { InlineAlert } from '../ui/InlineAlert.tsx';
import { PROVIDER_NAMES } from '../ui/oauth.tsx';
import { TextField } from '../ui/TextField.tsx';
import type { FieldErrors, Provider } from '../ui/types.ts';
import { AuthPanel } from './parts.tsx';

export type CompleteSignUpValues = { email: string; username: string; firstName: string; lastName: string };

type CompleteSignUpScreenProps =
  | { status: 'expired' }
  | { status: 'sent'; email: string }
  | {
      status: 'form';
      provider: Provider;
      initialValues: CompleteSignUpValues;
      onSubmit: (values: CompleteSignUpValues) => void;
      submitting?: boolean;
      errors?: FieldErrors<keyof CompleteSignUpValues>;
      formError?: string;
    };

function CompleteSignUpForm(props: Extract<CompleteSignUpScreenProps, { status: 'form' }>) {
  const { provider, initialValues, onSubmit, submitting = false, errors = {}, formError } = props;
  const [values, setValues] = useState(initialValues);
  const set = (field: keyof CompleteSignUpValues) => (value: string) => setValues({ ...values, [field]: value });

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(values);
  }

  return (
    <AuthPanel title="Complete your sign-up" intro={`We filled in what ${PROVIDER_NAMES[provider]} told us. Check it, change anything, and you are in.`}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-sm">
        {formError && <FormErrorBanner message={formError} />}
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
        <TextField label="Email" type="email" autoComplete="email" value={values.email} onChange={set('email')} error={errors.email} />
        <Button type="submit" loading={submitting}>
          Create my profile
        </Button>
      </form>
    </AuthPanel>
  );
}

export function CompleteSignUpScreen(props: CompleteSignUpScreenProps) {
  if (props.status === 'form') return <CompleteSignUpForm {...props} />;
  if (props.status === 'sent') {
    return (
      <AuthPanel title="Check your inbox">
        <InlineAlert tone="success" title="Almost done">
          We sent a link to {props.email}. Open it to verify your email, then log in with the same provider.
        </InlineAlert>
      </AuthPanel>
    );
  }
  return (
    <AuthPanel title="Complete your sign-up">
      <InlineAlert tone="warning" title="This sign-up expired">
        It stays open for 30 minutes after you come back from the provider. Start again from Sign up.
      </InlineAlert>
      <ButtonLink to="/register" variant="secondary">
        Back to Sign up
      </ButtonLink>
    </AuthPanel>
  );
}
