import { randomBytes } from 'node:crypto';

export function uniqueUsername(): string {
  return `u${randomBytes(6).toString('hex')}`;
}

export function uniqueEmail(): string {
  return `${randomBytes(6).toString('hex')}@example.test`;
}

export const STRONG_PASSWORD = 'violet kettle sparrow 42';
