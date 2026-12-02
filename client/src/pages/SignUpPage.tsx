import { useState } from 'react';
import { validateRegister } from '@matcha/shared/validation.ts';
import { api } from '../api.ts';
import { SignUpScreen, type SignUpValues } from '../screens/SignUpScreen.tsx';
import type { FieldErrors } from '../ui/types.ts';

const GENERIC_ERROR = 'Something went wrong on our side. Please try again.';

export function SignUpPage() {
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<FieldErrors<keyof SignUpValues>>({});
  const [formError, setFormError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();

  async function submit(values: SignUpValues) {
    setFormError(undefined);
    const parsed = validateRegister(values);
    if (!parsed.ok) {
      setErrors(parsed.fields);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const result = await api('POST /api/auth/register', parsed.value);
      if (result.ok) {
        setSentTo(parsed.value.email);
      } else if (result.error.fields) {
        setErrors(result.error.fields);
      } else {
        setFormError(result.error.message);
      }
    } catch {
      setFormError(GENERIC_ERROR);
    } finally {
      setSubmitting(false);
    }
  }

  return <SignUpScreen onSubmit={(values) => void submit(values)} submitting={submitting} errors={errors} formError={formError} sentTo={sentTo} />;
}
