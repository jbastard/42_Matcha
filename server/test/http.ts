import type { TestApp } from './app.ts';

export function sendJson(
  app: TestApp,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<Response> {
  return fetch(`${app.url}${path}`, {
    method,
    headers: { Origin: app.origin, ...(body !== undefined && { 'Content-Type': 'application/json' }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function postJson(app: TestApp, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Response> {
  return sendJson(app, 'POST', path, body, { 'Content-Type': 'application/json', ...headers });
}

export function getJson(app: TestApp, path: string, headers: Record<string, string> = {}): Promise<Response> {
  return sendJson(app, 'GET', path, undefined, headers);
}
