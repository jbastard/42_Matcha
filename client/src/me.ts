import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '@matcha/shared/api/common.ts';
import type { Me, ProfilePatchBody } from '@matcha/shared/api/me.ts';
import { api, ApiProtocolError, request } from './api.ts';
import { useSession } from './session.tsx';

export const ME_KEY = ['me'];

export type ProfileUpdate = { ok: true; me: Me } | { ok: false; error: ApiError; retryAfter: number };

export function useMe() {
  return useQuery({ queryKey: ME_KEY, queryFn: () => api('GET /api/me') });
}

export function useUpdateMe() {
  const queryClient = useQueryClient();
  const { state, refresh } = useSession();
  const wasComplete = state.status === 'ready' && state.visitor.state === 'complete';

  return useMutation({
    mutationFn: async (body: ProfilePatchBody): Promise<ProfileUpdate> => {
      try {
        const { payload, response } = await request('PATCH /api/me', body);
        if ('ok' in payload) return { ok: false, error: payload.error, retryAfter: Number(response.headers.get('Retry-After')) };
        return { ok: true, me: payload };
      } catch (error) {
        if (error instanceof ApiProtocolError && error.status === 400 && error.error) return { ok: false, error: error.error, retryAfter: 0 };
        throw error;
      }
    },
    onSuccess: (update) => {
      if (!update.ok) return;
      queryClient.setQueryData(ME_KEY, update.me);
      if (update.me.profileComplete !== wasComplete) refresh();
    },
  });
}
