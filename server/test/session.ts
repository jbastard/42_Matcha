import assert from 'node:assert/strict';
import type { TestApp } from './app.ts';
import { postJson } from './http.ts';
import type { TestUser } from './users.ts';

export const SESSION_COOKIE = '__Host-sid';

export function sessionCookieOf(response: Response): string {
  const header = response.headers.getSetCookie().find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
  assert.ok(header, 'Expected a Set-Cookie header for the session');
  return header.split(';')[0];
}

export function tokenOf(cookie: string): string {
  return cookie.slice(SESSION_COOKIE.length + 1);
}

export async function logIn(app: TestApp, user: Pick<TestUser, 'username' | 'password'>): Promise<string> {
  const response = await postJson(app, '/api/auth/login', { username: user.username, password: user.password });
  assert.equal(response.status, 200);
  return sessionCookieOf(response);
}

export function asCookie(cookie: string): Record<string, string> {
  return { Cookie: cookie };
}
