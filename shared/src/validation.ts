import type { LoginBody, PasswordResetBody, PasswordResetRequestBody, RegisterBody, VerifyBody } from './api/auth.ts';
import type { DeleteAccountBody, EmailChangeBody, PasswordChangeBody } from './api/me.ts';

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

const EMAIL_MAX_LENGTH = 254;
const EMAIL_LOCAL_MAX_LENGTH = 64;
const EMAIL_FORBIDDEN = /[\s,;<>"'\p{Cc}]/u;
const EMAIL_DOMAIN = /^[^.@]+(\.[^.@]+)+$/;
const USERNAME = /^[a-z0-9_]{3,20}$/;
const NAME = /^[\p{L}\p{M}' -]+$/u;
const NAME_MAX_LENGTH = 50;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

type Rule = (value: string) => string | null;

export type Validation<T> = { ok: true; value: T } | { ok: false; fields: Record<string, string> };

export function normalise(value: string): string {
  return value.trim().normalize('NFC');
}

function lowercase(value: string): string {
  return value.toLowerCase();
}

function length(value: string): number {
  return [...value].length;
}

function email(value: string): string | null {
  const message = 'Enter one valid email address.';
  const parts = value.split('@');
  if (length(value) > EMAIL_MAX_LENGTH || EMAIL_FORBIDDEN.test(value) || parts.length !== 2) return message;
  const [local, domain] = parts;
  if (local.length === 0 || local.length > EMAIL_LOCAL_MAX_LENGTH || !EMAIL_DOMAIN.test(domain)) return message;
  return null;
}

function username(value: string): string | null {
  return USERNAME.test(value) ? null : 'Use 3 to 20 lowercase letters, digits or underscores.';
}

function name(value: string): string | null {
  const valid = length(value) >= 1 && length(value) <= NAME_MAX_LENGTH && NAME.test(value) && /\p{L}/u.test(value);
  return valid ? null : 'Use 1 to 50 letters, spaces, hyphens or apostrophes.';
}

function password(value: string): string | null {
  const size = length(value);
  return size >= PASSWORD_MIN_LENGTH && size <= PASSWORD_MAX_LENGTH
    ? null
    : `Use ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters.`;
}

function credential(value: string): string | null {
  const size = length(value);
  return size >= 1 && size <= PASSWORD_MAX_LENGTH ? null : `Enter your password, up to ${PASSWORD_MAX_LENGTH} characters.`;
}

function token(value: string): string | null {
  return TOKEN.test(value) ? null : 'This link is not valid.';
}

function validateFields<Body extends Record<string, string>>(
  input: unknown,
  rules: { [Field in keyof Body]: Rule },
  prepare: Partial<Record<keyof Body, (value: string) => string>> = {},
): Validation<Body> {
  const source = typeof input === 'object' && input !== null && !Array.isArray(input) ? input : {};
  const value: Record<string, string> = {};
  const fields: Record<string, string> = {};
  for (const [field, rule] of Object.entries<Rule>(rules)) {
    const raw = (source as Record<string, unknown>)[field];
    if (typeof raw !== 'string') {
      fields[field] = 'This field is required.';
      continue;
    }
    const normalised = (prepare[field] ?? ((text: string) => text))(normalise(raw));
    const message = rule(normalised);
    if (message) fields[field] = message;
    else value[field] = normalised;
  }
  return Object.keys(fields).length === 0 ? { ok: true, value: value as Body } : { ok: false, fields };
}

export function validateRegister(input: unknown): Validation<RegisterBody> {
  return validateFields<RegisterBody>(
    input,
    { email, username, firstName: name, lastName: name, password },
    { email: lowercase, username: lowercase },
  );
}

export function validateLogin(input: unknown): Validation<LoginBody> {
  return validateFields<LoginBody>(input, { username, password: credential }, { username: lowercase });
}

export function validateVerify(input: unknown): Validation<VerifyBody> {
  return validateFields<VerifyBody>(input, { token });
}

export function validatePasswordResetRequest(input: unknown): Validation<PasswordResetRequestBody> {
  return validateFields<PasswordResetRequestBody>(input, { email }, { email: lowercase });
}

export function validatePasswordReset(input: unknown): Validation<PasswordResetBody> {
  return validateFields<PasswordResetBody>(input, { token, password });
}

export function validatePasswordChange(input: unknown): Validation<PasswordChangeBody> {
  return validateFields<PasswordChangeBody>(input, { currentPassword: credential, newPassword: password });
}

export function validateDeleteAccount(input: unknown): Validation<DeleteAccountBody> {
  return validateFields<DeleteAccountBody>(input, { currentPassword: credential });
}

export function validateEmailChange(input: unknown): Validation<EmailChangeBody> {
  return validateFields<EmailChangeBody>(input, { email, currentPassword: credential }, { email: lowercase });
}
