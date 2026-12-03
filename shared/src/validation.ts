import type { LoginBody, PasswordResetBody, PasswordResetRequestBody, RegisterBody, VerifyBody } from './api/auth.ts';
import type { Gender } from './api/common.ts';
import type {
  DeleteAccountBody,
  EmailChangeBody,
  LocationBody,
  LocationSearchQuery,
  LocationSource,
  PasswordChangeBody,
  ProfilePatchBody,
  ProfilePictureBody,
  TagsBody,
  TagSuggestionsQuery,
} from './api/me.ts';

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

const EMAIL_MAX_LENGTH = 254;
const EMAIL_LOCAL_MAX_LENGTH = 64;
const EMAIL_FORBIDDEN = /[\s,;<>"'\p{Cc}]/u;
const EMAIL_DOMAIN = /^[^.@]+(\.[^.@]+)+$/;
const USERNAME = /^[a-z0-9_]{3,20}$/;
const NAME = /^[\p{L}' -]+$/u;
const NAME_MAX_LENGTH = 50;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const GENDERS: readonly Gender[] = ['man', 'woman'];
const BIOGRAPHY_MAX_LENGTH = 500;
const FORBIDDEN_IN_FREE_TEXT = /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u;
const BIRTH_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MIN_AGE = 18;
const MAX_AGE = 120;
const TAG = /^[a-z0-9-]{2,30}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOCATION_QUERY_MIN_LENGTH = 2;
const LOCATION_QUERY_MAX_LENGTH = 200;
const LOCATION_SOURCES: readonly LocationSource[] = ['gps', 'manual'];
export const MAX_TAGS = 10;

type Rule = (value: string) => string | null;

export type Validation<T> = { ok: true; value: T } | { ok: false; fields: Record<string, string> };

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

export function normalise(value: string): string {
  return value.trim().normalize('NFC');
}

export function normaliseTag(value: string): string {
  return normalise(value).toLowerCase().replace(/^#+/, '');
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

function freeText(value: string, { lineBreaks }: { lineBreaks: boolean }): boolean {
  return !FORBIDDEN_IN_FREE_TEXT.test(lineBreaks ? value.replaceAll('\n', '') : value);
}

function biography(value: string): string | null {
  const size = length(value);
  if (size < 1 || size > BIOGRAPHY_MAX_LENGTH) return `Use 1 to ${BIOGRAPHY_MAX_LENGTH} characters.`;
  return freeText(value, { lineBreaks: true }) ? null : 'Remove the control or direction characters.';
}

function ageOn(birthDate: { year: number; month: number; day: number }, today: Date): number {
  const month = today.getUTCMonth() + 1;
  const day = today.getUTCDate();
  const birthdayPassed = month > birthDate.month || (month === birthDate.month && day >= birthDate.day);
  return today.getUTCFullYear() - birthDate.year - (birthdayPassed ? 0 : 1);
}

function birthDate(value: string, today: Date): string | null {
  const match = BIRTH_DATE.exec(value);
  const [year, month, day] = match ? match.slice(1).map(Number) : [0, 0, 0];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!match || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return 'Enter a valid date.';
  }
  const age = ageOn({ year, month, day }, today);
  if (age < MIN_AGE) return `You must be ${MIN_AGE} or older.`;
  return age > MAX_AGE ? 'Enter your real Birth Date.' : null;
}

function isGender(value: unknown): value is Gender {
  return GENDERS.includes(value as Gender);
}

type PatchRule = (raw: unknown) => { value: unknown } | { error: string };

function textRule(rule: Rule): PatchRule {
  return (raw) => {
    if (typeof raw !== 'string') return { error: 'This field must be text.' };
    const value = normalise(raw);
    const message = rule(value);
    return message ? { error: message } : { value };
  };
}

export function validateProfilePatch(input: unknown, today: Date): Validation<ProfilePatchBody> {
  const rules: Record<keyof ProfilePatchBody, PatchRule> = {
    firstName: textRule(name),
    lastName: textRule(name),
    gender: (raw) => (isGender(raw) ? { value: raw } : { error: 'Choose man or woman.' }),
    interestedIn: (raw) => {
      const valid = Array.isArray(raw) && raw.length > 0 && raw.every(isGender) && new Set(raw).size === raw.length;
      return valid ? { value: GENDERS.filter((gender) => raw.includes(gender)) } : { error: 'Choose at least one.' };
    },
    biography: textRule(biography),
    birthDate: textRule((value) => birthDate(value, today)),
  };
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { ok: false, fields: { body: 'The request body must be an object.' } };
  }
  const value: Record<string, unknown> = {};
  const fields: Record<string, string> = {};
  for (const [field, raw] of Object.entries(input)) {
    const rule = Object.hasOwn(rules, field) ? rules[field as keyof ProfilePatchBody] : null;
    if (rule === null) {
      fields[field] = 'This field cannot be changed here.';
      continue;
    }
    if (raw === null) {
      fields[field] = 'This field is required.';
      continue;
    }
    const outcome = rule(raw);
    if ('error' in outcome) fields[field] = outcome.error;
    else value[field] = outcome.value;
  }
  return Object.keys(fields).length === 0 ? { ok: true, value: value as ProfilePatchBody } : { ok: false, fields };
}

export function validateTags(input: unknown): Validation<TagsBody> {
  const count = { ok: false as const, fields: { tags: `Choose 1 to ${MAX_TAGS} tags.` } };
  const raw = typeof input === 'object' && input !== null ? (input as Record<string, unknown>).tags : undefined;
  if (!Array.isArray(raw) || !raw.every((tag) => typeof tag === 'string')) return count;
  const tags = [...new Set(raw.map(normaliseTag))];
  if (tags.length < 1 || tags.length > MAX_TAGS) return count;
  if (!tags.every((tag) => TAG.test(tag))) return { ok: false, fields: { tags: 'Use 2 to 30 lowercase letters, digits or hyphens per tag.' } };
  return { ok: true, value: { tags } };
}

export function validateProfilePicture(input: unknown): Validation<ProfilePictureBody> {
  return validateFields<ProfilePictureBody>(input, { photoId: (value) => (isUuid(value) ? null : 'Choose one of your photos.') });
}

export function validateTagPrefix(input: unknown): Validation<TagSuggestionsQuery> {
  return validateFields<TagSuggestionsQuery>(
    input,
    { prefix: (value) => (TAG.test(value) ? null : 'Type 2 to 30 lowercase letters, digits or hyphens.') },
    { prefix: normaliseTag },
  );
}

function locationQuery(value: string): string | null {
  const size = length(value);
  if (size < LOCATION_QUERY_MIN_LENGTH || size > LOCATION_QUERY_MAX_LENGTH) {
    return `Type ${LOCATION_QUERY_MIN_LENGTH} to ${LOCATION_QUERY_MAX_LENGTH} characters.`;
  }
  return freeText(value, { lineBreaks: false }) ? null : 'Remove the control or direction characters.';
}

export function validateLocationQuery(input: unknown): Validation<LocationSearchQuery> {
  return validateFields<LocationSearchQuery>(input, { q: locationQuery });
}

function coordinate(raw: unknown, limit: number): number | null {
  return typeof raw === 'number' && Number.isFinite(raw) && Math.abs(raw) <= limit ? raw : null;
}

export function validateLocation(input: unknown): Validation<LocationBody> {
  const body = typeof input === 'object' && input !== null && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const source = LOCATION_SOURCES.find((candidate) => candidate === body.source);
  const lat = coordinate(body.lat, 90);
  const lng = coordinate(body.lng, 180);
  const fields: Record<string, string> = {};
  if (source === undefined) fields.source = 'Choose gps or manual.';
  if (lat === null) fields.lat = 'Send a latitude between -90 and 90.';
  if (lng === null) fields.lng = 'Send a longitude between -180 and 180.';
  if (source === undefined || lat === null || lng === null) return { ok: false, fields };
  return { ok: true, value: { source, lat, lng } };
}
