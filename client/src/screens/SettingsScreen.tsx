import { KeyRound, UserRoundX } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, ButtonLink } from '../ui/Button.tsx';
import { Dialog, DialogClose } from '../ui/Dialog.tsx';
import { EmptyState } from '../ui/EmptyState.tsx';
import { FormErrorBanner } from '../ui/FormErrorBanner.tsx';
import { dayAndTime } from '../ui/format.ts';
import { InlineAlert } from '../ui/InlineAlert.tsx';
import { PasswordField } from '../ui/PasswordField.tsx';
import { PasswordStrength } from '../ui/PasswordStrength.tsx';
import { ProfilePicture } from '../ui/ProfilePicture.tsx';
import { TextField } from '../ui/TextField.tsx';
import { type OAuthErrorCode, oauthErrorText, PROVIDER_NAMES } from '../ui/oauth.tsx';
import { ProviderLogo } from '../ui/ProviderLogo.tsx';
import type { BlockedUserData, FieldErrors, MeData, Provider } from '../ui/types.ts';
import { PageTitle } from './parts.tsx';

export type AccountValues = { firstName: string; lastName: string };
export type EmailChangeValues = { email: string; currentPassword: string };
export type PasswordChangeValues = { currentPassword: string; newPassword: string };

type FormProps<Values, Field extends string> = {
  onSubmit: (values: Values) => void;
  submitting?: boolean;
  errors?: FieldErrors<Field>;
  formError?: string;
  done?: boolean;
};

type SettingsScreenProps = {
  me: MeData;
  account?: FormProps<AccountValues, keyof AccountValues>;
  emailChange?: FormProps<EmailChangeValues, keyof EmailChangeValues> & { onCancelPending: () => void; cancelling?: boolean };
  passwordChange: FormProps<PasswordChangeValues, keyof PasswordChangeValues>;
  blocked?: { users: BlockedUserData[]; onUnblock: (id: string) => void; unblockingId?: string };
  deletion?: FormProps<string, 'currentPassword'> & { defaultOpen?: boolean };
  linkedAccounts?: LinkedAccountsProps;
};

export type LinkedAccount = { provider: Provider; login: string | null };

type LinkedAccountsProps = {
  accounts: LinkedAccount[];
  onLink: (provider: Provider) => void;
  onUnlink: (provider: Provider) => void;
  pending?: Provider;
  error?: OAuthErrorCode;
  justLinked?: Provider;
};

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-sm rounded-card bg-surface p-md shadow-card">
      <div className="flex flex-col gap-3xs">
        <h2 id={id} className="text-heading">
          {title}
        </h2>
        {intro && <p className="text-text-muted">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

function SubmitRow({ label, submitting }: { label: string; submitting?: boolean }) {
  return (
    <div className="flex justify-end">
      <Button type="submit" loading={submitting}>
        {label}
      </Button>
    </div>
  );
}

function AccountForm({ me, onSubmit, submitting, errors = {}, formError, done }: { me: MeData } & NonNullable<SettingsScreenProps['account']>) {
  const [values, setValues] = useState<AccountValues>({ firstName: me.firstName, lastName: me.lastName });
  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(values);
  }
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-sm">
      {formError && <FormErrorBanner message={formError} />}
      {done && <InlineAlert tone="success">Your names are saved.</InlineAlert>}
      <TextField label="Username" value={me.username} onChange={() => {}} readOnly hint="Your username never changes." />
      <div className="grid gap-sm md:grid-cols-2">
        <TextField label="First name" autoComplete="given-name" value={values.firstName} onChange={(firstName) => setValues({ ...values, firstName })} error={errors.firstName} />
        <TextField label="Last name" autoComplete="family-name" value={values.lastName} onChange={(lastName) => setValues({ ...values, lastName })} error={errors.lastName} />
      </div>
      <SubmitRow label="Save names" submitting={submitting} />
    </form>
  );
}

function ReadOnlyAccount({ me }: { me: MeData }) {
  return (
    <div className="flex flex-col gap-sm">
      <TextField label="Username" value={me.username} onChange={() => {}} readOnly />
      <div className="grid gap-sm md:grid-cols-2">
        <TextField label="First name" value={me.firstName} onChange={() => {}} readOnly />
        <TextField label="Last name" value={me.lastName} onChange={() => {}} readOnly />
      </div>
      <TextField label="Email" value={me.email} onChange={() => {}} readOnly />
    </div>
  );
}

function SetPasswordPrompt({ action }: { action: string }) {
  return (
    <InlineAlert
      tone="info"
      title="Set a password first"
      action={
        <ButtonLink to="/forgot-password" variant="secondary" size="sm" icon={KeyRound}>
          Set a password
        </ButtonLink>
      }
    >
      You log in through a Linked Account, so you have no password yet. To {action}, set one with the reset link we
      email you.
    </InlineAlert>
  );
}

function EmailForm({ me, onSubmit, submitting, errors = {}, formError, onCancelPending, cancelling }: { me: MeData } & NonNullable<SettingsScreenProps['emailChange']>) {
  const [values, setValues] = useState<EmailChangeValues>({ email: '', currentPassword: '' });
  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(values);
  }
  return (
    <div className="flex flex-col gap-sm">
      <p>
        Current email: <span className="font-label break-all">{me.email}</span>
      </p>
      {me.pendingEmail && (
        <InlineAlert
          tone="info"
          title="Waiting for confirmation"
          action={
            <Button variant="secondary" size="sm" loading={cancelling} onClick={onCancelPending}>
              Cancel
            </Button>
          }
        >
          We sent a link to <span className="font-label break-all">{me.pendingEmail}</span>. Your email changes once you
          open it.
        </InlineAlert>
      )}
      {me.hasPassword ? (
        <form noValidate onSubmit={submit} className="flex flex-col gap-sm">
          {formError && <FormErrorBanner message={formError} />}
          <TextField label="New email" type="email" autoComplete="email" value={values.email} onChange={(email) => setValues({ ...values, email })} error={errors.email} />
          <PasswordField
            label="Current password"
            autoComplete="current-password"
            value={values.currentPassword}
            onChange={(currentPassword) => setValues({ ...values, currentPassword })}
            error={errors.currentPassword}
          />
          <SubmitRow label="Send the confirmation link" submitting={submitting} />
        </form>
      ) : (
        <SetPasswordPrompt action="change your email" />
      )}
    </div>
  );
}

function PasswordForm({ onSubmit, submitting, errors = {}, formError, done }: SettingsScreenProps['passwordChange']) {
  const [values, setValues] = useState<PasswordChangeValues>({ currentPassword: '', newPassword: '' });
  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(values);
  }
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-sm">
      {formError && <FormErrorBanner message={formError} />}
      {done && <InlineAlert tone="success">Password changed. Your other sessions are logged out.</InlineAlert>}
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        value={values.currentPassword}
        onChange={(currentPassword) => setValues({ ...values, currentPassword })}
        error={errors.currentPassword}
      />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        value={values.newPassword}
        onChange={(newPassword) => setValues({ ...values, newPassword })}
        error={errors.newPassword}
      />
      <PasswordStrength password={values.newPassword} />
      <SubmitRow label="Change password" submitting={submitting} />
    </form>
  );
}

function BlockedList({ users, onUnblock, unblockingId }: NonNullable<SettingsScreenProps['blocked']>) {
  if (users.length === 0) return <EmptyState icon={UserRoundX} message="You haven't blocked anyone." />;
  return (
    <ul className="flex flex-col divide-y divide-border">
      {users.map((user) => (
        <li key={user.id} className="flex flex-wrap items-center gap-xs py-xs">
          <ProfilePicture name={user.firstName} src={user.profilePictureUrl} decorative />
          <div className="flex min-w-none grow flex-col">
            <p>
              <span className="font-label">{user.firstName}</span> <span className="text-text-muted">@{user.username}</span>
            </p>
            <p className="flex flex-wrap items-center gap-2xs text-small text-text-muted">
              <span>
                Blocked <time dateTime={user.blockedAt}>{dayAndTime(user.blockedAt)}</time>
              </span>
              {user.reported && (
                <span className="rounded-pill border border-border-strong px-2xs text-caption font-label text-text">Reported</span>
              )}
            </p>
          </div>
          <Button variant="secondary" size="sm" loading={unblockingId === user.id} onClick={() => onUnblock(user.id)}>
            Unblock<span className="sr-only"> {user.firstName}</span>
          </Button>
        </li>
      ))}
    </ul>
  );
}

function DeleteAccount({ onSubmit, submitting, errors = {}, formError, defaultOpen }: NonNullable<SettingsScreenProps['deletion']>) {
  const [password, setPassword] = useState('');
  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(password);
  }
  return (
    <Dialog
      title="Delete your account?"
      description="Your profile, photos, Crushes and Conversations are erased at once. This cannot be undone."
      defaultOpen={defaultOpen}
      trigger={<Button variant="danger">Delete account</Button>}
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-sm">
        {formError && <FormErrorBanner message={formError} />}
        <PasswordField label="Current password" autoComplete="current-password" value={password} onChange={setPassword} error={errors.currentPassword} />
        <div className="flex flex-wrap justify-end gap-xs">
          <DialogClose asChild>
            <Button variant="secondary">Keep my account</Button>
          </DialogClose>
          <Button type="submit" variant="danger" loading={submitting}>
            Delete for good
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function LinkedAccounts({ accounts, onLink, onUnlink, pending, error, justLinked, hasPassword }: LinkedAccountsProps & { hasPassword: boolean }) {
  const linkedCount = accounts.filter((account) => account.login !== null).length;
  return (
    <div className="flex flex-col gap-sm">
      {error && <FormErrorBanner message={oauthErrorText(error)} />}
      {justLinked && <InlineAlert tone="success">{PROVIDER_NAMES[justLinked]} is linked. You can now log in with it.</InlineAlert>}
      <ul className="flex flex-col divide-y divide-border">
        {accounts.map(({ provider, login }) => {
          const canUnlink = hasPassword || linkedCount > 1;
          return (
            <li key={provider} className="flex flex-wrap items-center gap-xs py-xs">
              <div className="flex min-w-none grow flex-col">
                <p className="flex items-center gap-2xs font-label">
                  <ProviderLogo provider={provider} />
                  {PROVIDER_NAMES[provider]}
                </p>
                <p className="text-small text-text-muted">{login ? `Linked as ${login}` : 'Not linked'}</p>
              </div>
              {login === null && (
                <Button variant="secondary" size="sm" loading={pending === provider} onClick={() => onLink(provider)}>
                  Link<span className="sr-only"> {PROVIDER_NAMES[provider]}</span>
                </Button>
              )}
              {login !== null && canUnlink && (
                <Button variant="secondary" size="sm" loading={pending === provider} onClick={() => onUnlink(provider)}>
                  Unlink<span className="sr-only"> {PROVIDER_NAMES[provider]}</span>
                </Button>
              )}
              {login !== null && !canUnlink && (
                <ButtonLink to="/forgot-password" variant="ghost" size="sm" icon={KeyRound}>
                  Set a password first
                </ButtonLink>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function SettingsScreen({ me, account, emailChange, passwordChange, blocked, deletion, linkedAccounts }: SettingsScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-md">
      <PageTitle title="Settings" />
      <Section id="settings-account" title="Account">
        {account ? <AccountForm me={me} {...account} /> : <ReadOnlyAccount me={me} />}
      </Section>
      {emailChange && (
        <Section id="settings-email" title="Email" intro="We send a confirmation link to the new address before it replaces the current one.">
          <EmailForm me={me} {...emailChange} />
        </Section>
      )}
      <Section id="settings-password" title="Password">
        {me.hasPassword ? (
          <PasswordForm {...passwordChange} />
        ) : (
          <div>
            <ButtonLink to="/forgot-password" variant="secondary" icon={KeyRound}>
              Set a password
            </ButtonLink>
          </div>
        )}
      </Section>
      {linkedAccounts && (
        <Section id="settings-linked" title="Linked accounts" intro="Log in with 42 or GitHub instead of your password.">
          <LinkedAccounts hasPassword={me.hasPassword} {...linkedAccounts} />
        </Section>
      )}
      {blocked && (
        <Section id="settings-blocked" title="Blocked users" intro="Unblocking makes you visible to each other again. Crushes removed by the block stay removed.">
          <BlockedList {...blocked} />
        </Section>
      )}
      {deletion && (
        <Section id="settings-delete" title="Delete account" intro="Permanent and immediate. Your username and email become free again.">
          {me.hasPassword ? (
            <div>
              <DeleteAccount {...deletion} />
            </div>
          ) : (
            <SetPasswordPrompt action="delete your account" />
          )}
        </Section>
      )}
    </div>
  );
}
