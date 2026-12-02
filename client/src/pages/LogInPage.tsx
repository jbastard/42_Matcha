import { useState } from 'react';
import { validateLogin } from '@matcha/shared/validation.ts';
import { request } from '../api.ts';
import { LogInScreen, type LogInOutcome, type LogInValues } from '../screens/LogInScreen.tsx';
import { useSession } from '../session.tsx';

const SECONDS_PER_MINUTE = 60;

function rateLimited(response: Response): LogInOutcome {
  const seconds = Number(response.headers.get('Retry-After'));
  return { kind: 'rate-limited', retryAfterMinutes: Math.max(1, Math.ceil(seconds / SECONDS_PER_MINUTE)) };
}

export function LogInPage() {
  const { signIn } = useSession();
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<LogInOutcome>();

  async function submit(values: LogInValues) {
    const parsed = validateLogin(values);
    if (!parsed.ok) {
      setOutcome({ kind: 'invalid-credentials' });
      return;
    }
    setSubmitting(true);
    try {
      const { payload, response } = await request('POST /api/auth/login', parsed.value);
      if (payload.ok) {
        signIn(payload);
      } else if (payload.error.code === 'email_not_verified') {
        setOutcome({ kind: 'unverified', resend: 'idle' });
      } else if (payload.error.code === 'rate_limited') {
        setOutcome(rateLimited(response));
      } else {
        setOutcome({ kind: 'invalid-credentials' });
      }
    } catch {
      setOutcome({ kind: 'invalid-credentials' });
    } finally {
      setSubmitting(false);
    }
  }

  async function resend(values: LogInValues) {
    const parsed = validateLogin(values);
    if (!parsed.ok) return;
    setOutcome({ kind: 'unverified', resend: 'sending' });
    try {
      const { payload, response } = await request('POST /api/auth/verify/resend', parsed.value);
      if (payload.ok) setOutcome({ kind: 'unverified', resend: 'sent' });
      else if (payload.error.code === 'rate_limited') setOutcome(rateLimited(response));
      else if (payload.error.code === 'invalid_credentials') setOutcome({ kind: 'invalid-credentials' });
      else setOutcome(undefined);
    } catch {
      setOutcome({ kind: 'unverified', resend: 'idle' });
    }
  }

  return (
    <LogInScreen
      onSubmit={(values) => void submit(values)}
      onResend={(values) => void resend(values)}
      submitting={submitting}
      outcome={outcome}
    />
  );
}
