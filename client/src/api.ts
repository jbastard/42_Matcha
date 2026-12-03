import type { ApiError } from '@matcha/shared/api/common.ts';
import type { ApiRoutes } from '@matcha/shared/api/routes.ts';

type RouteKey = keyof ApiRoutes;

type RouteArgs<Route extends RouteKey> = ApiRoutes[Route] extends { params: infer Params extends Record<string, string> }
  ? [params: Params]
  : ApiRoutes[Route] extends { body: infer Body }
    ? [body: Body]
    : ApiRoutes[Route] extends { query: infer Query extends Record<string, string> }
      ? [query: Query]
      : [];

export class ApiProtocolError extends Error {
  readonly status: number;
  readonly error: ApiError | null;

  constructor(status: number, error: ApiError | null) {
    super(error?.message ?? `Request failed with status ${status}`);
    this.status = status;
    this.error = error;
  }
}

export async function request<Route extends RouteKey>(
  route: Route,
  ...args: RouteArgs<Route>
): Promise<{ payload: ApiRoutes[Route]['response']; response: Response }> {
  const [method, pattern] = route.split(' ');
  const [input] = args;
  const params = pattern.includes('/:') ? (input as Record<string, string>) : null;
  const path = params ? pattern.replace(/:(\w+)/g, (_match, name: string) => encodeURIComponent(params[name])) : pattern;
  const body = method === 'GET' || params ? undefined : input;
  const query = method === 'GET' && input && !params ? `?${new URLSearchParams(input as Record<string, string>)}` : '';
  const json = body !== undefined && !(body instanceof FormData);
  const response = await fetch(`${path}${query}`, {
    method,
    headers: json ? { 'Content-Type': 'application/json' } : undefined,
    body: json ? JSON.stringify(body) : (body as FormData | undefined),
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (payload as { error?: ApiError } | null)?.error ?? null;
    throw new ApiProtocolError(response.status, error);
  }
  return { payload: payload as ApiRoutes[Route]['response'], response };
}

export async function api<Route extends RouteKey>(route: Route, ...args: RouteArgs<Route>): Promise<ApiRoutes[Route]['response']> {
  return (await request(route, ...args)).payload;
}
