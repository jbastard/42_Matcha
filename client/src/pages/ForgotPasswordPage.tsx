import { useState } from 'react';
import { validatePasswordResetRequest } from '@matcha/shared/validation.ts';
import { api } from '../api.ts';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen.tsx';

const GENERIC_ERROR = 'Something went wrong on our side. Please try again.';

export function ForgotPasswordPage() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [sent, setSent] = useState(false);

  async function submit(email: string) {
    setFormError(undefined);
    const parsed = validatePasswordResetRequest({ email });
    if (!parsed.ok) {
      setError(parsed.fields.email);
      return;
    }
    setError(undefined);
    setSubmitting(true);
    try {
      const result = await api('POST /api/auth/password-reset/request', parsed.value);
      if (result.ok) setSent(true);
      else setFormError(result.error.message);
    } catch {
      setFormError(GENERIC_ERROR);
    } finally {
      setSubmitting(false);
    }
  }

  return <ForgotPasswordScreen onSubmit={(email) => void submit(email)} submitting={submitting} sent={sent} error={error} formError={formError} />;
}
