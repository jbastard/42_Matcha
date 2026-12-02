import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { validateVerify } from '@matcha/shared/validation.ts';
import { api } from '../api.ts';
import { ConfirmEmailScreen, type ConfirmEmailStatus } from '../screens/ConfirmEmailScreen.tsx';

export function ConfirmEmailPage() {
  const [params] = useSearchParams();
  const parsed = validateVerify({ token: params.get('token') });
  const token = parsed.ok ? parsed.value.token : null;
  const [outcome, setOutcome] = useState<Exclude<ConfirmEmailStatus, 'pending'> | null>(null);
  const posted = useRef(false);

  useEffect(() => {
    if (token === null || posted.current) return;
    posted.current = true;
    api('POST /api/auth/email-change/confirm', { token })
      .then((result) => setOutcome(result.ok ? 'done' : result.error.code === 'validation_failed' ? 'taken' : 'invalid'))
      .catch(() => setOutcome('invalid'));
  }, [token]);

  return <ConfirmEmailScreen status={token === null ? 'invalid' : (outcome ?? 'pending')} />;
}
