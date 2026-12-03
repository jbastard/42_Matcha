import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '@matcha/shared/api/common.ts';
import type { Me, ProfilePatchBody, TagsBody } from '@matcha/shared/api/me.ts';
import { validateTagPrefix } from '@matcha/shared/validation.ts';
import { api, ApiProtocolError, request } from './api.ts';
import { waitText } from './pages/errors.ts';
import { useSession } from './session.tsx';

export const ME_KEY = ['me'];

export type ProfileUpdate = { ok: true; me: Me } | { ok: false; error: ApiError; retryAfter: number };

export function failureText(update: Extract<ProfileUpdate, { ok: false }>): string {
  return update.error.code === 'rate_limited' ? waitText(update.retryAfter) : update.error.message;
}

type ProfileWrite<Body> = (body: Body) => Promise<{ payload: Me | { ok: false; error: ApiError }; response: Response }>;

export function useMe() {
  return useQuery({ queryKey: ME_KEY, queryFn: () => api('GET /api/me') });
}

export function useProfileMutation<Body>(write: ProfileWrite<Body>) {
  const queryClient = useQueryClient();
  const { state, refresh } = useSession();
  const user = state.status === 'ready' && state.visitor.state !== 'logged-out' ? state.visitor.user : null;
  const wasComplete = state.status === 'ready' && state.visitor.state === 'complete';

  return useMutation({
    mutationFn: async (body: Body): Promise<ProfileUpdate> => {
      try {
        const { payload, response } = await write(body);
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
      const profilePictureUrl = update.me.profile.photos.find((photo) => photo.isProfilePicture)?.url ?? null;
      if (update.me.profileComplete !== wasComplete || profilePictureUrl !== user?.profilePictureUrl) refresh();
    },
  });
}

export function useUpdateMe() {
  return useProfileMutation((body: ProfilePatchBody) => request('PATCH /api/me', body));
}

export function useUpdateTags() {
  return useProfileMutation((body: TagsBody) => request('PUT /api/me/tags', body));
}

export function useUploadPhoto() {
  return useProfileMutation(async (photo: File) => {
    const form = new FormData();
    form.append('photo', photo);
    const { payload, response } = await request('POST /api/me/photos', form);
    return { payload: payload.ok ? payload.me : payload, response };
  });
}

export function useDeletePhoto() {
  return useProfileMutation((id: string) => request('DELETE /api/me/photos/:id', { id }));
}

export function useChooseProfilePicture() {
  return useProfileMutation((photoId: string) => request('PUT /api/me/profile-picture', { photoId }));
}

export function useTagSuggestions(query: string): string[] {
  const parsed = validateTagPrefix({ prefix: query });
  const prefix = parsed.ok ? parsed.value.prefix : '';
  const suggestions = useQuery({
    queryKey: ['tags', prefix],
    queryFn: async () => {
      const found = await api('GET /api/tags', { prefix });
      return Array.isArray(found) ? found : [];
    },
    enabled: parsed.ok,
    placeholderData: (previous) => previous,
  });
  return parsed.ok ? (suggestions.data ?? []) : [];
}
