import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { Me } from '@matcha/shared/api/me.ts';
import { validateDeleteAccount, validateEmailChange, validatePasswordChange, validateProfilePatch } from '@matcha/shared/validation.ts';
import { api, request } from '../api.ts';
import { ME_KEY, useMe, useUpdateMe } from '../me.ts';
import { useSession } from '../session.tsx';
import { SettingsScreen, type AccountValues, type EmailChangeValues, type PasswordChangeValues } from '../screens/SettingsScreen.tsx';
import { PageTitle } from '../screens/parts.tsx';
import { ErrorState } from '../ui/ErrorState.tsx';
import { Loading, TextSkeleton } from '../ui/Skeleton.tsx';
import type { FieldErrors } from '../ui/types.ts';
import { GENERIC_ERROR, waitText } from './errors.ts';

type AccountState = { done: boolean; errors: FieldErrors<keyof AccountValues>; formError?: string };

type PasswordState = { submitting: boolean; done: boolean; errors: FieldErrors<keyof PasswordChangeValues>; formError?: string; attempt: number };

type EmailState = { submitting: boolean; cancelling: boolean; errors: FieldErrors<keyof EmailChangeValues>; formError?: string; attempt: number };

function retryAfter(response: Response): number {
  return Number(response.headers.get('Retry-After'));
}

type DeletionState = { submitting: boolean; errors: FieldErrors<'currentPassword'>; formError?: string; attempt: number };

export function SettingsPage() {
  const { dropDeletedAccount } = useSession();
  const queryClient = useQueryClient();
  const me = useMe();
  const updateMe = useUpdateMe();
  const [account, setAccount] = useState<AccountState>({ done: false, errors: {} });
  const [email, setEmail] = useState<EmailState>({ submitting: false, cancelling: false, errors: {}, attempt: 0 });
  const [password, setPassword] = useState<PasswordState>({ submitting: false, done: false, errors: {}, attempt: 0 });

  const [deletion, setDeletion] = useState<DeletionState>({ submitting: false, errors: {}, attempt: 0 });

  function setMe(updated: Me) {
    queryClient.setQueryData(ME_KEY, updated);
  }

  async function changeNames(values: AccountValues) {
    const parsed = validateProfilePatch(values, new Date());
    if (!parsed.ok) {
      setAccount({ done: false, errors: parsed.fields });
      return;
    }
    setAccount({ done: false, errors: {} });
    try {
      const update = await updateMe.mutateAsync(parsed.value);
      if (update.ok) {
        setAccount({ done: true, errors: {} });
        return;
      }
      const { code, fields, message } = update.error;
      if (code === 'rate_limited') setAccount({ done: false, errors: {}, formError: waitText(update.retryAfter) });
      else setAccount({ done: false, errors: fields ?? {}, formError: fields ? undefined : message });
    } catch {
      setAccount({ done: false, errors: {}, formError: GENERIC_ERROR });
    }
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
      const formError = code === 'rate_limited' ? waitText(retryAfter(response)) : Object.keys(errors).length === 0 ? message : undefined;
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
      const formError = code === 'rate_limited' ? waitText(retryAfter(response)) : Object.keys(errors).length === 0 ? message : undefined;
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
      const formError = code === 'rate_limited' ? waitText(retryAfter(response)) : Object.keys(errors).length === 0 ? message : undefined;
      setDeletion((state) => ({ ...state, submitting: false, errors, formError }));
    } catch {
      setDeletion((state) => ({ ...state, submitting: false, formError: GENERIC_ERROR }));
    }
  }

  if (me.isError) return <ErrorState message="We could not load your settings." onRetry={() => void me.refetch()} retrying={me.isFetching} />;
  if (me.data === undefined) {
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
      me={me.data}
      account={{
        onSubmit: (values) => void changeNames(values),
        submitting: updateMe.isPending,
        errors: account.errors,
        formError: account.formError,
        done: account.done,
      }}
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
