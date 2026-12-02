import { useEffect, useState } from 'react';
import type { Me } from '@matcha/shared/api/me.ts';
import { validatePasswordChange } from '@matcha/shared/validation.ts';
import { api, request } from '../api.ts';
import { SettingsScreen, type PasswordChangeValues } from '../screens/SettingsScreen.tsx';
import { PageTitle } from '../screens/parts.tsx';
import { ErrorState } from '../ui/ErrorState.tsx';
import { Loading, TextSkeleton } from '../ui/Skeleton.tsx';
import type { FieldErrors } from '../ui/types.ts';

const GENERIC_ERROR = 'Something went wrong on our side. Please try again.';
const SECONDS_PER_MINUTE = 60;

type PasswordState = { submitting: boolean; done: boolean; errors: FieldErrors<keyof PasswordChangeValues>; formError?: string; attempt: number };

function waitText(response: Response): string {
  const minutes = Math.max(1, Math.ceil(Number(response.headers.get('Retry-After')) / SECONDS_PER_MINUTE));
  return `Too many attempts. Try again in ${minutes === 1 ? '1 minute' : `${minutes} minutes`}.`;
}

export function SettingsPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [password, setPassword] = useState<PasswordState>({ submitting: false, done: false, errors: {}, attempt: 0 });

  useEffect(() => {
    let current = true;
    api('GET /api/me').then(
      (loaded) => current && setMe(loaded),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  function retry() {
    setFailed(false);
    setAttempt((value) => value + 1);
  }

  async function changePassword(values: PasswordChangeValues) {
    const parsed = validatePasswordChange(values);
    if (!parsed.ok) {
      setPassword((state) => ({ ...state, done: false, errors: parsed.fields, formError: undefined }));
      return;
    }
    setPassword((state) => ({ ...state, submitting: true, done: false, errors: {}, formError: undefined }));
    try {
      const { payload, response } = await request('PUT /api/me/password', parsed.value);
      if (payload.ok) {
        setPassword((state) => ({ submitting: false, done: true, errors: {}, attempt: state.attempt + 1 }));
        return;
      }
      const { code, fields, message } = payload.error;
      const errors = code === 'wrong_password' ? { currentPassword: fields?.currentPassword } : code === 'validation_failed' ? { newPassword: fields?.newPassword } : {};
      const formError = code === 'rate_limited' ? waitText(response) : Object.keys(errors).length === 0 ? message : undefined;
      setPassword((state) => ({ ...state, submitting: false, errors, formError }));
    } catch {
      setPassword((state) => ({ ...state, submitting: false, formError: GENERIC_ERROR }));
    }
  }

  if (failed) return <ErrorState message="We could not load your settings." onRetry={retry} />;
  if (me === null) {
    return (
      <Loading label="Loading your settings" className="mx-auto flex w-full max-w-prose flex-col gap-md">
        <PageTitle title="Settings" />
        <TextSkeleton lines={4} />
      </Loading>
    );
  }
  return (
    <SettingsScreen
      key={password.attempt}
      me={me}
      passwordChange={{
        onSubmit: (values) => void changePassword(values),
        submitting: password.submitting,
        errors: password.errors,
        formError: password.formError,
        done: password.done,
      }}
    />
  );
}
