import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { validateVerify } from '@matcha/shared/validation.ts';
import { api } from '../api.ts';
import { EmailVerificationScreen } from '../screens/EmailVerificationScreen.tsx';

export function VerifyPage() {
  const [params] = useSearchParams();
  const parsed = validateVerify({ token: params.get('token') });
  const token = parsed.ok ? parsed.value.token : null;
  const [outcome, setOutcome] = useState<'done' | 'invalid' | null>(null);
  const posted = useRef(false);

  useEffect(() => {
    if (token === null || posted.current) return;
    posted.current = true;
    api('POST /api/auth/verify', { token })
      .then((result) => setOutcome(result.ok ? 'done' : 'invalid'))
      .catch(() => setOutcome('invalid'));
  }, [token]);

  return <EmailVerificationScreen status={token === null ? 'invalid' : (outcome ?? 'pending')} />;
}
