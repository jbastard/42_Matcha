import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { ApiRoutes } from '@matcha/shared/api/routes.ts';
import type { ApiError } from '@matcha/shared/api/common.ts';

export type ApiHandler<Route extends keyof ApiRoutes> = RequestHandler<
  ApiRoutes[Route] extends { params: infer Params extends Record<string, string> } ? Params : ParamsDictionary,
  ApiRoutes[Route]['response'] | { error: ApiError },
  unknown
>;

export function apiError(code: string, message: string, fields?: Record<string, string>): { error: ApiError } {
  return { error: { code, message, ...(fields && { fields }) } };
}

export function businessFailure(code: string, message: string, fields?: Record<string, string>): { ok: false; error: ApiError } {
  return { ok: false, ...apiError(code, message, fields) };
}

export function invalidRequest(fields: Record<string, string>): { error: ApiError } {
  return apiError('invalid_request', 'Some fields are not valid.', fields);
}
