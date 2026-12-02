import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { validatePasswordReset, validateVerify } from '@matcha/shared/validation.ts';
import { api } from '../api.ts';
import { ResetPasswordScreen } from '../screens/ResetPasswordScreen.tsx';
import { useSession } from '../session.tsx';

const GENERIC_ERROR = 'Something went wrong on our side. Please try again.';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const { refresh } = useSession();
  const token = params.get('token');
  const [status, setStatus] = useState<'form' | 'done' | 'invalid'>('form');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(password: string) {
    const parsed = validatePasswordReset({ token, password });
    if (!parsed.ok) {
      if (parsed.fields.token) setStatus('invalid');
      else setError(parsed.fields.password);
      return;
    }
    setError(undefined);
    setSubmitting(true);
    try {
      const result = await api('POST /api/auth/password-reset', parsed.value);
      if (result.ok) {
        setStatus('done');
        refresh();
      } else if (result.error.code === 'invalid_token') {
        setStatus('invalid');
      } else {
        setError(result.error.fields?.password ?? result.error.message);
      }
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      setSubmitting(false);
    }
  }

  return <ResetPasswordScreen status={validateVerify({ token }).ok ? status : 'invalid'} onSubmit={(password) => void submit(password)} submitting={submitting} error={error} />;
}
