import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { argon2id, hash, type HashOptions } from 'argon2';
import { commonPasswordKeys } from '@matcha/shared/password-keys.ts';

const ARGON2_OPTIONS: HashOptions = { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };

export type PasswordContext = { username: string; firstName: string; lastName: string; email: string };

let commonPasswords: Set<string> | null = null;

function loadCommonPasswords(): Set<string> {
  commonPasswords ??= new Set(readFileSync(join(import.meta.dirname, 'common-passwords.txt'), 'utf8').split('\n'));
  return commonPasswords;
}

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export function passwordPolicyViolation(password: string, context: PasswordContext): string | null {
  const keys = commonPasswordKeys(password);
  if (keys.some((key) => loadCommonPasswords().has(key))) {
    return 'This password is too common. Choose something harder to guess.';
  }
  const personal = [context.username, context.firstName, context.lastName, context.email, context.email.split('@')[0]];
  const personalKeys = new Set(personal.flatMap(commonPasswordKeys));
  if (keys.some((key) => personalKeys.has(key))) {
    return 'Your password cannot be your username, your name or your email.';
  }
  return null;
}
