import { useEffect, useState } from 'react';
import type { Me } from '@matcha/shared/api/me.ts';
import { validateDeleteAccount, validateEmailChange, validatePasswordChange } from '@matcha/shared/validation.ts';
import { api, request } from '../api.ts';
import { useSession } from '../session.tsx';
import { SettingsScreen, type EmailChangeValues, type PasswordChangeValues } from '../screens/SettingsScreen.tsx';
import { PageTitle } from '../screens/parts.tsx';
import { ErrorState } from '../ui/ErrorState.tsx';
import { Loading, TextSkeleton } from '../ui/Skeleton.tsx';
import type { FieldErrors } from '../ui/types.ts';

const GENERIC_ERROR = 'Something went wrong on our side. Please try again.';
const SECONDS_PER_MINUTE = 60;

type PasswordState = { submitting: boolean; done: boolean; errors: FieldErrors<keyof PasswordChangeValues>; formError?: string; attempt: number };

type EmailState = { submitting: boolean; cancelling: boolean; errors: FieldErrors<keyof EmailChangeValues>; formError?: string; attempt: number };

function waitText(response: Response): string {
  const minutes = Math.max(1, Math.ceil(Number(response.headers.get('Retry-After')) / SECONDS_PER_MINUTE));
  return `Too many attempts. Try again in ${minutes === 1 ? '1 minute' : `${minutes} minutes`}.`;
}

type DeletionState = { submitting: boolean; errors: FieldErrors<'currentPassword'>; formError?: string; attempt: number };

export function SettingsPage() {
  const { dropDeletedAccount } = useSession();
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [email, setEmail] = useState<EmailState>({ submitting: false, cancelling: false, errors: {}, attempt: 0 });
  const [password, setPassword] = useState<PasswordState>({ submitting: false, done: false, errors: {}, attempt: 0 });

  const [deletion, setDeletion] = useState<DeletionState>({ submitting: false, errors: {}, attempt: 0 });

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

  async function changeEmail(values: EmailChangeValues) {
    const parsed = validateEmailChange(values);
    if (!parsed.ok) {
      setEmail((state) => ({ ...state, errors: parsed.fields, formError: undefined }));
      return;
    }
    setEmail((state) => ({ ...state, submitting: true, errors: {}, formError: undefined }));
    try {
      const { payload, response } = await request('PUT /api/me/email', parsed.value);
      if (payload.ok) {
        setMe(payload.me);
        setEmail((state) => ({ submitting: false, cancelling: false, errors: {}, attempt: state.attempt + 1 }));
        return;
      }
      const { code, fields, message } = payload.error;
      const errors = code === 'wrong_password' ? { currentPassword: fields?.currentPassword } : code === 'validation_failed' ? { email: fields?.email } : {};
      const formError = code === 'rate_limited' ? waitText(response) : Object.keys(errors).length === 0 ? message : undefined;
      setEmail((state) => ({ ...state, submitting: false, errors, formError }));
    } catch {
      setEmail((state) => ({ ...state, submitting: false, formError: GENERIC_ERROR }));
    }
  }

  async function cancelPendingEmail() {
    setEmail((state) => ({ ...state, cancelling: true, formError: undefined }));
    try {
      const updated = await api('DELETE /api/me/email/pending');
      setMe(updated);
      setEmail((state) => ({ ...state, cancelling: false }));
    } catch {
      setEmail((state) => ({ ...state, cancelling: false, formError: GENERIC_ERROR }));
    }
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

  async function deleteAccount(currentPassword: string) {
    const parsed = validateDeleteAccount({ currentPassword });
    if (!parsed.ok) {
      setDeletion((state) => ({ ...state, errors: parsed.fields, formError: undefined }));
      return;
    }
    setDeletion((state) => ({ ...state, submitting: true, errors: {}, formError: undefined }));
    try {
      const { payload, response } = await request('DELETE /api/me', parsed.value);
      if (payload.ok) {
        dropDeletedAccount();
        return;
      }
      const { code, fields, message } = payload.error;
      const errors = code === 'wrong_password' ? { currentPassword: fields?.currentPassword } : {};
      const formError = code === 'rate_limited' ? waitText(response) : Object.keys(errors).length === 0 ? message : undefined;
      setDeletion((state) => ({ ...state, submitting: false, errors, formError }));
    } catch {
      setDeletion((state) => ({ ...state, submitting: false, formError: GENERIC_ERROR }));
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
      key={`${email.attempt}-${password.attempt}`}
      me={me}
      emailChange={{
        onSubmit: (values) => void changeEmail(values),
        onCancelPending: () => void cancelPendingEmail(),
        submitting: email.submitting,
        cancelling: email.cancelling,
        errors: email.errors,
        formError: email.formError,
      }}
      passwordChange={{
        onSubmit: (values) => void changePassword(values),
        submitting: password.submitting,
        errors: password.errors,
        formError: password.formError,
        done: password.done,
      }}
      deletion={{
        onSubmit: (value) => void deleteAccount(value),
        submitting: deletion.submitting,
        errors: deletion.errors,
        formError: deletion.formError,
      }}
    />
  );
}
